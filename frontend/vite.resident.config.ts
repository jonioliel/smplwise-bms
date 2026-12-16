import { defineConfig, type Plugin } from 'vite';

// TENANTS-PAGE-2690 (docs/changes/CR-TENANTS-2690.md 10.1, docs/security/TENANTS_RESIDENT_GATE.md section 8): the residents' page is a
// SEPARATE Vite build - its own entry (resident.html -> src/resident/main.ts), its own output folder OUTSIDE smplwise_vms/www (the
// operator app) and outside www-public (the public ticket pages); no chunk shared with either. Served ONLY by the residents' gate on the
// public listener (services/tenants/gate_app.py): `<out>/index.html` at /<prefix>/ and /<prefix>/d, `<out>/assets/<name>-<hash>.<ext>` at
// /<prefix>/assets/. Relative asset addresses (`base: './'`), because the gate's prefix is a setting. No service worker, no module-preload
// polyfill (no inline script: CSP `script-src 'self'`), no inline style, no data: address (CSP `img-src 'self' blob:`), no source map.
//   npm run build:resident          -> dist-resident/ (local look, Playwright evidence)
//   npm run build:resident:addon    -> ../smplwise_vms/www-resident/ (the add-on image; part of build:addon)

/** The gate reads index.html: the entry keeps its descriptive name in the source tree. */
function entryAsIndex(): Plugin {
  return {
    name: 'resident-entry-as-index',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [key, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && item.fileName === 'resident.html') {
          item.fileName = 'index.html';
          delete bundle[key];
          bundle['index.html'] = item;
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [entryAsIndex()],
  build: {
    outDir: 'dist-resident', // the add-on copy is `--outDir ../smplwise_vms/www-resident` (package.json); never a folder from the environment
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { resident: 'resident.html' },
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
