import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Browser-translated strings for the manifest (extension name, description).
const LOCALES_DIR = resolve('public/_locales');

type MessageFile = Record<string, { message: string; description?: string }>;

const read = (locale: string): MessageFile =>
  JSON.parse(readFileSync(resolve(LOCALES_DIR, locale, 'messages.json'), 'utf8')) as MessageFile;

describe('manifest translations', () => {
  const locales = readdirSync(LOCALES_DIR).sort();

  it('ships English and Brazilian Portuguese', () => {
    expect(locales).toEqual(['en', 'pt_BR']);
  });

  it('has the same keys, all non-empty, in every locale', () => {
    const keys = Object.keys(read('en')).sort();
    for (const locale of locales) {
      const messages = read(locale);
      expect(Object.keys(messages).sort(), locale).toEqual(keys);
      for (const key of keys) expect(messages[key]?.message, `${locale}.${key}`).toBeTruthy();
    }
  });

  it('defines every message the manifest uses', () => {
    const config = readFileSync(resolve('wxt.config.ts'), 'utf8');
    const used = [...config.matchAll(/__MSG_(\w+)__/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const key of used) expect(read('en')).toHaveProperty(key ?? '');
  });

  it('keeps store descriptions within the 132-character limit', () => {
    for (const locale of locales) {
      expect(read(locale).extDescription?.message.length, locale).toBeLessThanOrEqual(132);
    }
  });
});
