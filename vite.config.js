import { defineConfig } from 'vite';

// GitHub Pages serves the site from /DeskCraft_Planner/, so production
// builds need that base path. The dev server keeps using /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/DeskCraft_Planner/' : '/',
  build: { chunkSizeWarningLimit: 1200 },
}));
