import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InvalidReportError, ReportNotFoundError } from '../../src/core/report';
import {
  CACHE_KEY,
  CACHE_SCHEMA,
  fetchReport,
  findBundleUrl,
  isValidCache,
  loadGameData,
  REPORT_ENDPOINT,
  waitForBundleUrl,
  type FetchLike,
} from '../../src/services/qe-client';
import {
  BUNDLE_URL,
  bundleFixture,
  gameDataFixture,
  jsonResponse,
  memoryStore,
  reportPayload,
} from '../helpers';

describe('isValidCache', () => {
  const data = gameDataFixture('br');
  const entry = { schema: CACHE_SCHEMA, locale: 'br', data };

  it('accepts an entry for the same bundle, locale and schema', () => {
    expect(isValidCache(entry, BUNDLE_URL, 'br')).toBe(true);
  });

  it.each([
    ['nothing', null],
    ['an array', []],
    ['an older schema', { ...entry, schema: CACHE_SCHEMA - 1 }],
    ['another locale', { ...entry, locale: 'en' }],
    ['another bundle', { ...entry, data: { ...data, version: 'other.js' } }],
    ['missing data', { ...entry, data: null }],
    ['broken items', { ...entry, data: { ...data, items: [] } }],
    ['missing raids', { ...entry, data: { ...data, raids: undefined } }],
    ['missing dungeons', { ...entry, data: { ...data, dungeons: 'x' } }],
    ['missing names', { ...entry, data: { ...data, itemNames: null } }],
  ])('rejects %s', (_label, value) => {
    expect(isValidCache(value, BUNDLE_URL, 'br')).toBe(false);
  });
});

const NOT_FOUND = { status: 'Report not found' };

function mockFetch(...responses: (Response | Error)[]) {
  const fn = vi.fn<FetchLike>();
  for (const response of responses) {
    if (response instanceof Error) fn.mockRejectedValueOnce(response);
    else fn.mockResolvedValueOnce(response);
  }
  return fn;
}

describe('fetchReport', () => {
  it('requests the report by id and parses it', async () => {
    const fetch = mockFetch(jsonResponse(reportPayload()));
    const report = await fetchReport('abc def', { fetch, retryDelays: [] });
    expect(fetch).toHaveBeenCalledWith(`${REPORT_ENDPOINT}?reportID=abc%20def`, {
      signal: null,
      credentials: 'omit',
    });
    expect(report.playerName).toBe('Testadin');
  });

  it('retries while a fresh report is still being saved', async () => {
    const fetch = mockFetch(
      jsonResponse(NOT_FOUND),
      jsonResponse(NOT_FOUND),
      jsonResponse(reportPayload()),
    );
    const report = await fetchReport('abc', { fetch, retryDelays: [0, 0, 0] });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(report.results.length).toBeGreaterThan(0);
  });

  it('retries network errors and server errors', async () => {
    const fetch = mockFetch(
      new TypeError('Failed to fetch'),
      new Response('oops', { status: 503 }),
      jsonResponse(reportPayload()),
    );
    await expect(fetchReport('abc', { fetch, retryDelays: [0, 0] })).resolves.toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('gives up after the last retry', async () => {
    const fetch = mockFetch(jsonResponse(NOT_FOUND), jsonResponse(NOT_FOUND));
    await expect(fetchReport('abc', { fetch, retryDelays: [0] })).rejects.toBeInstanceOf(
      ReportNotFoundError,
    );
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not retry client errors or invalid data', async () => {
    const notFound = mockFetch(new Response('', { status: 404 }));
    await expect(fetchReport('abc', { fetch: notFound, retryDelays: [0] })).rejects.toThrow(
      'HTTP 404',
    );
    expect(notFound).toHaveBeenCalledTimes(1);

    const invalid = mockFetch(jsonResponse({ nothing: true }));
    await expect(fetchReport('abc', { fetch: invalid, retryDelays: [0] })).rejects.toBeInstanceOf(
      InvalidReportError,
    );
    expect(invalid).toHaveBeenCalledTimes(1);
  });

  describe('with fake timers', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('waits between attempts using the default delays', async () => {
      const fetch = mockFetch(jsonResponse(NOT_FOUND), jsonResponse(reportPayload()));
      const promise = fetchReport('abc', { fetch });
      await vi.advanceTimersByTimeAsync(499);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(promise).resolves.toBeDefined();
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('stops waiting when aborted', async () => {
      const controller = new AbortController();
      const fetch = mockFetch(jsonResponse(NOT_FOUND));
      const promise = fetchReport('abc', {
        fetch,
        signal: controller.signal,
        retryDelays: [10_000],
      });
      const assertion = expect(promise).rejects.toThrow('stop');
      await vi.advanceTimersByTimeAsync(10);
      controller.abort(new Error('stop'));
      await assertion;
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });

  it('rethrows immediately when aborted during a request', async () => {
    const controller = new AbortController();
    controller.abort(new Error('stop'));
    const fetch = vi.fn<FetchLike>().mockRejectedValue(new TypeError('aborted'));
    await expect(fetchReport('abc', { fetch, signal: controller.signal })).rejects.toThrow(
      'aborted',
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not retry when aborted while a request was in flight', async () => {
    const controller = new AbortController();
    const fetch = mockFetch(jsonResponse(NOT_FOUND));
    const promise = fetchReport('abc', { fetch, signal: controller.signal, retryDelays: [0] });
    controller.abort(new Error('stop'));
    await expect(promise).rejects.toBeInstanceOf(ReportNotFoundError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('findBundleUrl', () => {
  it("finds QE Live's main bundle among other scripts", () => {
    document.head.innerHTML = `
      <script src="https://www.googletagmanager.com/gtag/js?id=x"></script>
      <script src="https://questionablyepic.com/live/static/js/main.a0851334.js"></script>`;
    expect(findBundleUrl(document)).toBe(
      'https://questionablyepic.com/live/static/js/main.a0851334.js',
    );
  });

  it('finds the bundle among loaded resources while Rocket Loader moves the tags', () => {
    // Regression: on the real site the <script> tag can be missing at document_idle.
    document.head.innerHTML = '';
    const resources = () => [
      'https://questionablyepic.com/cdn-cgi/scripts/rocket-loader.min.js',
      'https://questionablyepic.com/live/static/js/main.a0851334.js?v=1',
    ];
    expect(findBundleUrl(document, resources)).toBe(
      'https://questionablyepic.com/live/static/js/main.a0851334.js?v=1',
    );
  });

  it('returns null when the bundle is nowhere to be found', () => {
    document.head.innerHTML = '<script src="https://example.com/app.js"></script>';
    expect(findBundleUrl(document, () => ['https://example.com/static/js/main.css'])).toBeNull();
  });

  it('reads the browser resource list by default', () => {
    document.head.innerHTML = '';
    expect(findBundleUrl(document)).toBeNull();
  });
});

describe('waitForBundleUrl', () => {
  it('returns as soon as the bundle appears', async () => {
    const find = vi
      .fn<() => string | null>()
      .mockReturnValueOnce(null)
      .mockReturnValueOnce(null)
      .mockReturnValue(BUNDLE_URL);
    await expect(waitForBundleUrl({ find, interval: 0 })).resolves.toBe(BUNDLE_URL);
    expect(find).toHaveBeenCalledTimes(3);
  });

  it('gives up after the timeout', async () => {
    const find = vi.fn<() => string | null>().mockReturnValue(null);
    await expect(waitForBundleUrl({ find, interval: 1, timeout: 3 })).resolves.toBeNull();
    expect(find).toHaveBeenCalledTimes(4);
  });

  it('looks in the current document by default', async () => {
    document.head.innerHTML = `<script src="${BUNDLE_URL}"></script>`;
    await expect(waitForBundleUrl()).resolves.toBe(BUNDLE_URL);
  });

  it('stops when aborted', async () => {
    const controller = new AbortController();
    // A non-Error reason is wrapped so callers always get an Error.
    controller.abort('navigated away');
    const find = () => null;
    await expect(waitForBundleUrl({ find, signal: controller.signal })).rejects.toThrow('Aborted');
  });
});

describe('loadGameData', () => {
  const textResponse = (body: string, status = 200) => new Response(body, { status });

  it('extracts the data from the bundle and caches it', async () => {
    const cache = memoryStore();
    const fetch = mockFetch(textResponse(bundleFixture()));
    const data = await loadGameData({ bundleUrl: BUNDLE_URL, locale: 'br', cache, fetch });
    expect(data?.items[271878]?.name).toBe('Chausses of Unbound Rancor');
    expect(fetch).toHaveBeenCalledWith(BUNDLE_URL, { signal: null });
    expect(cache.data.get(CACHE_KEY)).toEqual({ schema: CACHE_SCHEMA, locale: 'br', data });
  });

  it('serves the cache for the same bundle and locale', async () => {
    const cache = memoryStore();
    await loadGameData({
      bundleUrl: BUNDLE_URL,
      locale: 'br',
      cache,
      fetch: mockFetch(textResponse(bundleFixture())),
    });
    const fetch = vi.fn<FetchLike>();
    const data = await loadGameData({ bundleUrl: BUNDLE_URL, locale: 'br', cache, fetch });
    expect(fetch).not.toHaveBeenCalled();
    expect(data?.version).toBe(BUNDLE_URL);
  });

  it.each([
    ['a new QE Live build', 'https://questionablyepic.com/live/static/js/main.new.js', 'br'],
    ['another locale', BUNDLE_URL, 'en'],
  ])('reads the bundle again for %s', async (_label, bundleUrl, locale) => {
    const cache = memoryStore();
    await loadGameData({
      bundleUrl: BUNDLE_URL,
      locale: 'br',
      cache,
      fetch: mockFetch(textResponse(bundleFixture())),
    });
    const fetch = mockFetch(textResponse(bundleFixture()));
    await loadGameData({ bundleUrl, locale, cache, fetch });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('survives a broken cache, and says so', async () => {
    const cache = memoryStore();
    const corrupt = new Error('corrupt');
    const quota = new Error('quota');
    cache.get = () => Promise.reject(corrupt);
    cache.set = () => Promise.reject(quota);
    const onWarning = vi.fn();
    const data = await loadGameData({
      bundleUrl: BUNDLE_URL,
      locale: 'en',
      cache,
      fetch: mockFetch(textResponse(bundleFixture())),
      onWarning,
    });
    expect(data).not.toBeNull();
    expect(onWarning).toHaveBeenCalledWith('could not read the cache', corrupt);
    expect(onWarning).toHaveBeenCalledWith('could not cache item data', quota);
  });

  it.each([
    ['the request fails', () => mockFetch(new TypeError('offline')), 'could not load item data'],
    [
      'the server errors',
      () => mockFetch(textResponse('', 500)),
      'bundle request failed with HTTP 500',
    ],
    [
      'the bundle has no item data',
      () => mockFetch(textResponse('console.log(1)')),
      'no item database found in the bundle',
    ],
  ])('returns null and warns when %s', async (_label, makeFetch, warning) => {
    const cache = memoryStore();
    const onWarning = vi.fn();
    const data = await loadGameData({
      bundleUrl: BUNDLE_URL,
      locale: 'en',
      cache,
      fetch: makeFetch(),
      onWarning,
    });
    expect(data).toBeNull();
    expect(cache.data.size).toBe(0);
    expect(onWarning).toHaveBeenCalledOnce();
    expect(onWarning.mock.calls[0]?.[0]).toBe(warning);
  });

  it('works without a warning handler', async () => {
    const data = await loadGameData({
      bundleUrl: BUNDLE_URL,
      locale: 'en',
      cache: memoryStore(),
      fetch: mockFetch(textResponse('', 500)),
    });
    expect(data).toBeNull();
  });

  it('propagates aborts', async () => {
    const controller = new AbortController();
    controller.abort(new Error('stop'));
    const fetch = vi.fn<FetchLike>().mockRejectedValue(new Error('stop'));
    await expect(
      loadGameData({
        bundleUrl: BUNDLE_URL,
        locale: 'en',
        cache: memoryStore(),
        fetch,
        signal: controller.signal,
      }),
    ).rejects.toThrow('stop');
  });
});
