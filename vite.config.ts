import { defineConfig } from 'vite';

/** GitHub Pages serves the project under its name, but development stays at the root. */
const PAGES_BASE = '/web-chess-draughts/';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
}));
