import preact from '@preact/preset-vite';
import { defineConfig } from 'wxt';

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  manifest: ({ browser }) => ({
    name: 'Upgrade Radar',
    description:
      "Unofficial companion for QE Live's Upgrade Finder: shows your best upgrades in one ranked panel.",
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
