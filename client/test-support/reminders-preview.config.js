import config from '../vite.config.js';

// Manual R9 acceptance with the disposable API, leaving the dev server untouched.
export default {
  ...config,
  preview: {
    port: 4174,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3002',
      '/assets/previews': 'http://127.0.0.1:3002',
    },
  },
};
