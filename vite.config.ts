import { execSync } from 'node:child_process'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

function commit() {
  // On pull_request events GITHUB_SHA is a temporary merge commit, so previews pass the head commit as COMMIT.
  const sha = process.env.COMMIT || process.env.GITHUB_SHA
  if (sha) return sha
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'dev'
  }
}

// Dev needs inline scripts (React refresh) and the HMR socket; only the build gets the strict policy.
function csp(): Plugin {
  return {
    name: 'csp',
    transformIndexHtml(html, ctx) {
      const dev = Boolean(ctx.server)
      const policy = [
        "default-src 'self'",
        dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
        dev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
        dev ? "connect-src 'self' ws://localhost:* ws://127.0.0.1:*" : "connect-src 'self'",
        // The dev server's blob worker imports the worker from the dev server, which the build does not.
        dev ? "worker-src blob: 'self'" : 'worker-src blob:',
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; ')
      return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`)
    },
  }
}

export default defineConfig({
  base: process.env.BASE_PATH || '/after-hours/',
  plugins: [react(), csp()],
  define: { __COMMIT__: JSON.stringify(commit()) },
  build: { assetsInlineLimit: 0 },
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts'] },
})
