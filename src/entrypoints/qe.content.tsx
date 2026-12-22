import '../ui/styles.css';
import { createRadarMounter } from '../content/mounter';
import { startWeightsInUseMounter } from '../content/weights-in-use-mounter';
import { startWeightsMounter } from '../content/weights-mounter';
import { weightsPage } from '../page/bridge';
import { createExtensionStore } from '../services/extension-store';
import { createWeightMemory } from '../services/weight-memory';
import { fetchReport, loadGameData, waitForBundleUrl } from '../services/qe-client';
import type { AppDeps } from '../ui/App';

export default defineContentScript({
  matches: ['https://questionablyepic.com/live/*', 'https://questionablyepic.com/ptr/*'],
  runAt: 'document_idle',

  main(ctx) {
    const store = createExtensionStore();
    const language = navigator.language || 'en';
    const onWarning = (message: string, cause?: unknown) => {
      console.warn(`[Upgrade Radar] ${message}`, cause ?? '');
    };

    const deps: AppDeps = {
      language,
      prefs: store,
      loadReport: (reportId, signal) => fetchReport(reportId, { signal }),
      loadGameData: async (signal) => {
        const bundleUrl = await waitForBundleUrl({ signal });
        if (!bundleUrl) {
          onWarning("QE Live's script bundle was not found on the page");
          return null;
        }
        return loadGameData({
          bundleUrl,
          // Portuguese names are always kept: the panel can switch to PT-BR
          // whatever the browser language is (English names are built in).
          locale: 'br',
          cache: store,
          signal,
          onWarning,
        });
      },
    };

    const mounter = createRadarMounter(deps);
    mounter.sync(location.pathname);

    // QE Live is a single-page app: "Go!" changes the URL without reloading.
    ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => {
      mounter.sync(newUrl.pathname);
    });
    const weightDeps = {
      prefs: store,
      language,
      page: weightsPage,
      memory: createWeightMemory(store),
    };
    const weights = startWeightsMounter({ ...weightDeps, saved: localStorage });
    const weightsInUse = startWeightsInUseMounter({
      ...weightDeps,
      pathname: () => location.pathname,
    });
    ctx.onInvalidated(() => {
      weights.stop();
      weightsInUse.stop();
      mounter.unmount();
    });
  },
});
