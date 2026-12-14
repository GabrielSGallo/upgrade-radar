import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { defaultUiLanguage, formatPercent, getMessages } from '../core/i18n';
import { buildUpgrades, rankUpgrades, toQeLocale } from '../core/ranking';
import type { GameData, UpgradeReport } from '../core/types';
import type { KeyValueStore } from '../services/qe-client';
import { LanguageSwitch } from './LanguageSwitch';
import { Panel } from './Panel';
import { DEFAULT_PREFERENCES, parsePreferences, PREFS_KEY, type Preferences } from './preferences';

export interface AppDeps {
  loadReport: (reportId: string, signal: AbortSignal) => Promise<UpgradeReport>;
  loadGameData: (signal: AbortSignal) => Promise<GameData | null>;
  prefs: KeyValueStore;
  /** The browser's language; the panel follows it until the user picks one. */
  language: string;
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; report: UpgradeReport; data: GameData | null };

interface AppProps {
  reportId: string;
  deps: AppDeps;
}

export function App({ reportId, deps }: AppProps) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const language = prefs.language ?? defaultUiLanguage(deps.language);
  const messages = getMessages(language);

  useEffect(() => {
    let active = true;
    deps.prefs
      .get(PREFS_KEY)
      .then((saved) => {
        if (active && saved !== null) setPrefs(parsePreferences(saved));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [deps.prefs]);

  const updatePrefs = useCallback(
    (patch: Partial<Preferences>) => {
      setPrefs((current) => {
        const next = { ...current, ...patch };
        deps.prefs.set(PREFS_KEY, next).catch(() => undefined);
        return next;
      });
    },
    [deps.prefs],
  );

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    Promise.all([
      deps.loadReport(reportId, controller.signal),
      deps.loadGameData(controller.signal).catch(() => null),
    ])
      .then(([report, data]) => {
        if (!controller.signal.aborted) setState({ status: 'ready', report, data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      });
    return () => {
      controller.abort();
    };
  }, [reportId, attempt, deps]);

  const upgrades = useMemo(
    () =>
      state.status === 'ready' ? buildUpgrades(state.report, state.data, toQeLocale(language)) : [],
    [state, language],
  );

  if (prefs.minimized) {
    const best = rankUpgrades(upgrades, prefs.options)[0];
    return (
      <button
        type="button"
        lang={language}
        class="ur-pill"
        aria-label={messages.expand}
        onClick={() => {
          updatePrefs({ minimized: false });
        }}
      >
        <span class="ur-logo" aria-hidden="true">
          ◎
        </span>
        {messages.title}
        {best && <span class="ur-percent">{formatPercent(best.percent, language)}</span>}
      </button>
    );
  }

  return (
    <section class="ur-panel" lang={language} aria-label={messages.title}>
      <header class="ur-header">
        <span class="ur-logo" aria-hidden="true">
          ◎
        </span>
        <div class="ur-header-text">
          <h2 class="ur-title">{messages.title}</h2>
          <span class="ur-muted ur-small">{messages.unofficial}</span>
        </div>
        <LanguageSwitch
          value={language}
          messages={messages}
          onChange={(picked) => {
            updatePrefs({ language: picked });
          }}
        />
        <button
          type="button"
          class="ur-icon-button"
          aria-label={messages.minimize}
          title={messages.minimize}
          onClick={() => {
            updatePrefs({ minimized: true });
          }}
        >
          –
        </button>
      </header>

      {state.status === 'loading' && (
        <p class="ur-status" role="status" aria-live="polite">
          {messages.loading}
        </p>
      )}

      {state.status === 'error' && (
        <div class="ur-status" role="alert">
          <p>{messages.errorTitle}</p>
          <p class="ur-muted ur-small">{state.message}</p>
          <button
            type="button"
            class="ur-button"
            onClick={() => {
              setAttempt((n) => n + 1);
            }}
          >
            {messages.retry}
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <Panel
          report={state.report}
          upgrades={upgrades}
          options={prefs.options}
          tab={prefs.tab}
          messages={messages}
          language={language}
          limitedData={state.data === null}
          onOptionsChange={(options) => {
            updatePrefs({ options });
          }}
          onTabChange={(tab) => {
            updatePrefs({ tab });
          }}
        />
      )}
    </section>
  );
}
