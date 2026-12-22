import { render } from 'preact';
import { defaultUiLanguage, type UiLanguage } from '../core/i18n';
import { isRetailSpec } from '../core/qe-character';
import type { WeightsState } from '../core/weights-state';
import { parsePreferences, PREFS_KEY } from '../ui/preferences';
import { WeightsInUse } from '../ui/WeightsInUse';
import type { WeightsMounter, WeightsMounterDeps } from './weights-mounter';

export const IN_USE_ROOT_ID = 'upgrade-radar-weights-in-use';

/** The tools whose results depend on the weights. */
const TOOL_PAGE = /\/(?:upgradefinder|topgear)\/?$/;
const HIDDEN_SELECTS = 'input[aria-hidden="true"]';

/** QE Live's Content selector and the row it shares with Playstyle. */
export function findContentSelector(doc: Document): { select: Element; row: Element } | null {
  const select = Array.from(doc.querySelectorAll<HTMLInputElement>(HIDDEN_SELECTS)).find(
    (input) => input.value === 'Raid' || input.value === 'Dungeon',
  );
  if (!select) return null;
  let row = select.parentElement;
  while (row && row.querySelectorAll(HIDDEN_SELECTS).length < 2) row = row.parentElement;
  return row && row !== doc.body ? { select, row } : null;
}

interface Deps extends Omit<WeightsMounterDeps, 'saved'> {
  pathname: () => string;
  /** Pause after a burst of page changes, in ms. */
  delay?: number;
}

/** Shows the weights in use beside the Content selector, kept up to date. */
export function startWeightsInUseMounter(
  { prefs, language, page, memory, pathname, delay = 50 }: Deps,
  doc: Document = document,
): WeightsMounter {
  let host: HTMLElement | null = null;
  let shown = '';
  let picked: UiLanguage = defaultUiLanguage(language);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function unmount() {
    if (host) {
      render(null, host);
      host.remove();
    }
    host = null;
    shown = '';
  }

  function mountAfter(row: Element): HTMLElement {
    if (host?.previousElementSibling === row) return host;
    unmount();
    host = doc.createElement('div');
    host.id = IN_USE_ROOT_ID;
    host.className = 'ur-root ur-root--inline';
    row.after(host);
    // Another tab may have saved weights since the last time.
    void memory.load().then(schedule);
    return host;
  }

  function show(row: Element, select: Element, state: WeightsState) {
    const target = mountAfter(row);
    memory.noteCustom(state);
    const saved = memory.notInUse(state);
    // Rendering changes the page too; skipping repeats stops the loop.
    const next = JSON.stringify([state, saved, picked]);
    if (next === shown) return;
    shown = next;
    render(
      <WeightsInUse
        state={state}
        saved={saved}
        language={picked}
        onRestore={() => {
          if (saved) page.use(select, saved);
          sync();
        }}
        onKeepDefaults={() => {
          memory.forget(state);
          sync();
        }}
      />,
      target,
    );
  }

  function sync() {
    clearTimeout(timer);
    timer = undefined;
    const found = TOOL_PAGE.test(pathname()) ? findContentSelector(doc) : null;
    const state = found && page.ask(found.select);
    if (state && isRetailSpec(state.spec)) show(found.row, found.select, state);
    else unmount();
  }

  function schedule() {
    if (!stopped) timer ??= setTimeout(sync, delay);
  }

  const observer = new MutationObserver(schedule);
  // Selecting another content only changes text inside the selector.
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
  void prefs
    .get(PREFS_KEY)
    .then((raw) => {
      picked = parsePreferences(raw).language ?? picked;
      schedule();
    })
    .catch(schedule);

  return {
    stop() {
      // Preferences may still be loading and must not bring it back.
      stopped = true;
      observer.disconnect();
      clearTimeout(timer);
      unmount();
    },
  };
}
