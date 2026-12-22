import { render } from 'preact';
import { defaultUiLanguage } from '../core/i18n';
import type { KeyValueStore } from '../services/qe-client';
import { parsePreferences, PREFS_KEY } from '../ui/preferences';
import { WeightHelper } from '../ui/WeightHelper';
import type { WeightsPage } from '../page/bridge';
import type { WeightMemory } from '../services/weight-memory';
import { sameFullWeights } from '../core/weights';
import { findWeightsForm, type WeightsForm } from './weights-form';

export const WEIGHTS_ROOT_ID = 'upgrade-radar-weights';

export interface WeightsMounterDeps {
  prefs: KeyValueStore;
  /** The browser's language, used until the user picks one in the panel. */
  language: string;
  /** QE Live's own saved settings. */
  saved: Pick<Storage, 'getItem'>;
  page: WeightsPage;
  memory: WeightMemory;
}

export interface WeightsMounter {
  stop(): void;
}

/** Remembers the weights when the user saves or resets them in the dialog. */
function rememberSaves(form: WeightsForm, memory: WeightMemory): () => void {
  let last = form.inUse();
  return form.subscribe(() => {
    const state = form.inUse();
    if (!state) return;
    if (last && sameFullWeights(last.weights, state.weights)) return;
    last = state;
    memory.update(state);
  });
}

/** Adds the weight helper whenever QE Live's stat weight form is open. */
export function startWeightsMounter(
  { prefs, language, saved, page, memory }: WeightsMounterDeps,
  doc: Document = document,
): WeightsMounter {
  let host: HTMLElement | null = null;
  let stopRemembering: (() => void) | null = null;

  function unmount() {
    stopRemembering?.();
    stopRemembering = null;
    if (!host) return;
    render(null, host);
    host.remove();
    host = null;
  }

  function sync() {
    if (host?.isConnected) return;
    unmount();
    const match = findWeightsForm(doc, saved, page);
    if (!match) return;

    const mounted = doc.createElement('div');
    mounted.id = WEIGHTS_ROOT_ID;
    mounted.className = 'ur-root ur-root--inline';
    match.container.append(mounted);
    host = mounted;
    stopRemembering = rememberSaves(match.form, memory);

    void prefs
      .get(PREFS_KEY)
      .catch(() => null)
      .then((raw) => {
        // The dialog may have closed while the preferences were loading.
        if (host !== mounted) return;
        const picked = parsePreferences(raw).language ?? defaultUiLanguage(language);
        render(<WeightHelper form={match.form} language={picked} />, mounted);
      });
  }

  const observer = new MutationObserver(sync);
  observer.observe(doc.body, { childList: true, subtree: true });
  sync();

  return {
    stop() {
      observer.disconnect();
      unmount();
    },
  };
}
