import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  root: resolve(__dirname, 'site'),
  base: '/flashcast/',
  build: {
    outDir: resolve(__dirname, 'site-dist'),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        main: resolve(__dirname, 'site/index.html'),
        designs: resolve(__dirname, 'site/designs/index.html')
      }
    }
  },
  server: {
    port: 5200,
    strictPort: true
  },
  preview: {
    port: 5201,
    strictPort: true
  }
})
