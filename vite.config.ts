import { defineConfig, type Plugin } from 'vite';
import { PAGES, translatePage } from './src/i18n/page.ts';

/** GitHub Pages serves the project under its name, but development stays at the root. */
const PAGES_BASE = '/web-chess-draughts/';

const SERVICE_WORKER = 'service-worker.js';

/** Files in `public` that the game needs offline. The others are only for sharing or installing. */
const PUBLIC_FILES = [
  'fonts/alegreya-sans-latin-400-normal.woff2',
  'fonts/alegreya-sans-latin-800-normal.woff2',
  'icon.svg',
  'icons/icon-192.png',
  ...Object.values(PAGES).map(({ manifest }) => manifest),
];

async function hash(parts: readonly (string | Uint8Array)[]): Promise<string> {
  const blob = new Blob(parts.map((part) => (typeof part === 'string' ? part : new Uint8Array(part))));
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].slice(0, 6).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Adds a page for each language that has its own address, so that shared links look right. */
function translatedPages(): Plugin {
  return {
    name: 'translated-pages',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') throw new Error('index.html was not built');
        const html = typeof page.source === 'string' ? page.source : new TextDecoder().decode(page.source);
        for (const language of ['fr', 'es'] as const) {
          const fileName = `${PAGES[language].path}index.html`;
          this.emitFile({ type: 'asset', fileName, source: translatePage(html, language) });
        }
      },
    },
  };
}

/** Tells the service worker which files make up this version of the game. */
function offlineFiles(): Plugin {
  let publicDir = '';
  return {
    name: 'offline-files',
    apply: 'build',
    configResolved: (config) => {
      publicDir = config.publicDir;
    },
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const worker = bundle[SERVICE_WORKER];
        if (worker?.type !== 'chunk') return;
        const built = Object.values(bundle).filter((file) => file !== worker);
        const contents = [
          worker.code,
          ...built.flatMap((file) => [file.fileName, file.type === 'chunk' ? file.code : file.source]),
          ...(await Promise.all(PUBLIC_FILES.map((file) => this.fs.readFile(`${publicDir}/${file}`)))),
        ];
        const files = [...built.map((file) => file.fileName.replace(/index\.html$/, '')).filter((name) => name !== ''), ...PUBLIC_FILES];
        worker.code = worker.code
          .replace('__FILES__', JSON.stringify(files))
          .replace('__VERSION__', JSON.stringify(await hash(contents)));
      },
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  plugins: [translatedPages(), offlineFiles()],
  build: {
    rollupOptions: {
      input: { index: 'index.html', 'service-worker': 'src/service-worker.ts' },
      output: {
        // The service worker needs a fixed address, or browsers would not find its new versions.
        entryFileNames: ({ name }) => (name === 'service-worker' ? SERVICE_WORKER : 'assets/[name]-[hash].js'),
      },
    },
  },
}));
