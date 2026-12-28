import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { noticesPlugin } from './scripts/notices.mjs'
import { gameVersion } from './scripts/version.mjs'
import { version as baseVersion } from './package.json'

const version = gameVersion(baseVersion)

// Two pages, one build: the full-screen game at /, and the slim mini game at
// /slim.html. They share nothing but the origin — src/slim/ imports nothing
// from src/, and src/ imports nothing from src/slim/.
export default defineConfig({
  define: { 'import.meta.env.VITE_GAME_VERSION': JSON.stringify(version) },
  plugins: [
    noticesPlugin(),
    {
      name: 'laser-head-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.txt', source: version + '\n' })
      },
    },
  ],
  base: '/laser-head/',
  server: {
    proxy: {
      '/laser-head/api/': {
        target: 'http://127.0.0.1:8793',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/laser-head\/api/, ''),
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        slim: fileURLToPath(new URL('./slim.html', import.meta.url)),
      },
    },
  },
})
