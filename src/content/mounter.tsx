import { render } from 'preact';
import { getReportIdFromPath } from '../core/report';
import { App, type AppDeps } from '../ui/App';

export const ROOT_ID = 'upgrade-radar-root';

export interface RadarMounter {
  /** Shows the panel on report pages and removes it everywhere else. */
  sync(pathname: string): void;
  unmount(): void;
}

export function createRadarMounter(deps: AppDeps, doc: Document = document): RadarMounter {
  let host: HTMLElement | null = null;
  let currentId: string | null = null;

  function unmount() {
    if (host) {
      render(null, host);
      host.remove();
    }
    host = null;
    currentId = null;
  }

  function sync(pathname: string) {
    const reportId = getReportIdFromPath(pathname);
    if (reportId === currentId) return;
    unmount();
    if (!reportId) return;

    host = doc.createElement('div');
    host.id = ROOT_ID;
    host.className = 'ur-root ur-root--floating';
    doc.body.append(host);
    render(<App key={reportId} reportId={reportId} deps={deps} />, host);
    currentId = reportId;
  }

  return { sync, unmount };
}
