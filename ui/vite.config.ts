import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Builds the glass controls into one script and one stylesheet that the static page loads:
// ../glass/glass.js and ../glass/glass.css. No server, no build step on GitHub Pages.
export default defineConfig({
  plugins: [tailwindcss(), react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: '../glass',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: 'src/main.tsx', formats: ['iife'], name: 'GlassUIBundle', fileName: () => 'glass.js', cssFileName: 'glass' },
  },
})
