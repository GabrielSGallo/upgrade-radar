import { render } from 'preact';
import { defaultUiLanguage } from '../core/i18n';
import type { KeyValueStore } from '../services/qe-client';
import { parsePreferences, PREFS_KEY } from '../ui/preferences';
import { WeightHelper } from '../ui/WeightHelper';
import { findWeightsForm, type AskWeights } from './weights-form';

export const WEIGHTS_ROOT_ID = 'upgrade-radar-weights';

export interface WeightsMounterDeps {
  prefs: KeyValueStore;
  /** The browser's language, used until the user picks one in the panel. */
  language: string;
  /** QE Live's own saved settings. */
  saved: Pick<Storage, 'getItem'>;
  ask: AskWeights;
}

export interface WeightsMounter {
  stop(): void;
}

/** Adds the weight helper whenever QE Live's stat weight form is open. */
export function startWeightsMounter(
  { prefs, language, saved, ask }: WeightsMounterDeps,
  doc: Document = document,
): WeightsMounter {
  let host: HTMLElement | null = null;

  function unmount() {
    if (!host) return;
    render(null, host);
    host.remove();
    host = null;
  }

  function sync() {
    if (host?.isConnected) return;
    unmount();
    const match = findWeightsForm(doc, saved, ask);
    if (!match) return;

    const mounted = doc.createElement('div');
    mounted.id = WEIGHTS_ROOT_ID;
    mounted.className = 'ur-root ur-root--inline';
    match.container.append(mounted);
    host = mounted;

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
