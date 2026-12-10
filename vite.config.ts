import pkg from './package.json'
import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    __NEONSTEAD_VERSION__: JSON.stringify(pkg.version),
  },
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser'],
        },
      },
    },
  },
})
