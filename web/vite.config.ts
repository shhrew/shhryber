import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig, loadEnv } from 'vite'

const config = defineConfig(({ mode }) => {
  // Share the root .env with docker compose so ports are configured in one place.
  const env = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '')
  process.env.API_URL ??= `http://localhost:${env.API_PORT || 8080}`

  return {
    resolve: { tsconfigPaths: true },
    server: { port: Number(env.WEB_PORT) || 3000, strictPort: true },
    plugins: [
      devtools(),
      nitro({ rollupConfig: { external: [/^@sentry\//] } }),
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
  }
})

export default config
