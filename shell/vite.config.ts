import { defineConfig } from 'vite';

/* One classic script (shell/shell.js) and one stylesheet (shell/shell.css).
   index.html loads the script before the old shell's main.js, so window.SHELL exists when main.js first draws. */
export default defineConfig({
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: '../build/shell',
    emptyOutDir: true,
    lib: { entry: 'src/main.tsx', formats: ['iife'], name: 'SFShell', fileName: () => 'shell.js', cssFileName: 'shell' },
  },
});
