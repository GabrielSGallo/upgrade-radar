import preact from '@preact/preset-vite';
import { defineConfig } from 'wxt';

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  manifest: ({ browser }) => ({
    // Translated in public/_locales (en, pt_BR).
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // Only the QE Live site. No popup, no background page, no other hosts.
    host_permissions: ['https://questionablyepic.com/*'],
    permissions: ['storage'],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'upgrade-radar@extension',
          strict_min_version: '128.0',
        },
      },
    }),
  }),
  vite: () => ({
    plugins: [preact()],
  }),
});
