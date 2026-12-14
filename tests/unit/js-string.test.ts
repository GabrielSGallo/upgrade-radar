import { describe, expect, it } from 'vitest';
import { decodeJsString, readJsStringLiteral } from '../../src/core/js-string';

describe('decodeJsString', () => {
  it.each([
    ['plain text', 'plain text'],
    ["Nek\\'zali", "Nek'zali"],
    ['say \\"hi\\"', 'say "hi"'],
    ['back\\\\slash', 'back\\slash'],
    ['Cora\\xe7\\xe3o', 'Coração'],
    ['\\u0428\\u043e', 'Шо'],
    ['\\u{1F525}', '🔥'],
    ['a\\nb\\tc', 'a\nb\tc'],
    ['\\r\\b\\f\\v\\0', '\r\b\f\v\0'],
    ['line\\\ncontinued', 'linecontinued'],
    ['line\\\r\ncontinued', 'linecontinued'],
    ['\\q unknown escape', 'q unknown escape'],
  ])('decodes %j', (input, expected) => {
    expect(decodeJsString(input)).toBe(expected);
  });

  it('keeps JSON escapes intact for a later JSON.parse', () => {
    const decoded = decodeJsString('{"name":"A\\\\u2019s"}');
    expect(JSON.parse(decoded)).toEqual({ name: 'A’s' });
  });
});

describe('readJsStringLiteral', () => {
  it('reads a single-quoted literal and skips escaped quotes', () => {
    const source = "x=JSON.parse('it\\'s ok')+1";
    const start = source.indexOf("'");
    expect(readJsStringLiteral(source, start)).toEqual({
      body: "it\\'s ok",
      end: source.indexOf(')'),
    });
  });

  it('reads a double-quoted literal', () => {
    expect(readJsStringLiteral('"a\\"b" rest', 0)).toEqual({ body: 'a\\"b', end: 6 });
  });

  it('returns null when there is no quote at the start index', () => {
    expect(readJsStringLiteral('abc', 0)).toBeNull();
  });

  it('returns null for an unterminated literal', () => {
    expect(readJsStringLiteral("'never ends", 0)).toBeNull();
  });
});
