import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'eazy-ui',
    compatibilityDate: '2026-12-14',
    workersDev: false,
    previewUrls: true,
    domains: ['ui.eazyreel.ai'],
    assets: {
      notFoundHandling: 'single-page-application',
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
