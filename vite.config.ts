import { fileURLToPath } from 'node:url'
import pkg from './package.json'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The classic client remains available for Canvas-only devices.
export default defineConfig({
  plugins: [react()],
  define: {
    __NEONSTEAD_VERSION__: JSON.stringify(pkg.version),
  },
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        classic: fileURLToPath(new URL('./classic.html', import.meta.url)),
        three: fileURLToPath(new URL('./3d.html', import.meta.url)),
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('phaser')) return 'phaser'
          if (id.includes('three')) return 'three'
          if (id.includes('react') || id.includes('scheduler')) return 'react'
          return undefined
        },
      },
    },
  },
})
