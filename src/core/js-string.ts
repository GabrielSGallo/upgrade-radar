const SIMPLE_ESCAPES: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  b: '\b',
  f: '\f',
  v: '\v',
  '0': '\0',
};

const ESCAPE = /\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|\r\n|[\s\S])/g;

/**
 * Decodes the body of a JavaScript string literal (without its quotes),
 * e.g. `Cora\xe7\xe3o` → `Coração`.
 */
export function decodeJsString(body: string): string {
  return body.replace(ESCAPE, (_match, seq: string) => {
    const first = seq[0];
    if (first === 'x' || (first === 'u' && seq[1] !== '{')) {
      return String.fromCharCode(parseInt(seq.slice(1), 16));
    }
    if (first === 'u') return String.fromCodePoint(parseInt(seq.slice(2, -1), 16));
    if (seq === '\n' || seq === '\r' || seq === '\r\n' || seq === ' ' || seq === ' ') {
      return ''; // line continuation
    }
    return SIMPLE_ESCAPES[seq] ?? seq;
  });
}

/**
 * Reads the string literal whose opening quote is at `start` and returns its
 * raw body (still escaped) and the index just past the closing quote.
 * Returns null if the literal is not terminated.
 */
export function readJsStringLiteral(
  source: string,
  start: number,
): { body: string; end: number } | null {
  const quote = source[start];
  if (quote !== "'" && quote !== '"') return null;
  for (let i = start + 1; i < source.length; i++) {
    const ch = source[i];
    if (ch === '\\') {
      i++;
    } else if (ch === quote) {
      return { body: source.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
}
