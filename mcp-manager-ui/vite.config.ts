import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Set by scripts/dev.mjs. It is not a VITE_ variable, so it never reaches the bundle.
const token = process.env.MCP_MANAGER_TOKEN
const fragment = token ? `#token=${token}` : ''

const printAccessLink = (): Plugin => ({
  name: 'print-access-link',
  configureServer(server) {
    const printUrls = server.printUrls.bind(server)
    server.printUrls = () => {
      printUrls()
      const url = server.resolvedUrls?.local[0]
      if (url && fragment) server.config.logger.info(`  Open this link: ${url}${fragment}\n`)
    }
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), printAccessLink()],
  server: {
    port: 3000,
    open: `/${fragment}`
  }
})
