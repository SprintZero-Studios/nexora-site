import { resolve } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { defineConfig } from 'vite'

// Tiny include plugin: <!--@name key="value"--> pulls src/partials/name.html
// and fills {{key}} holes, so nav and footer live in one place.
function partials() {
  const dir = resolve(import.meta.dirname, 'src/partials')
  return {
    name: 'nexora-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<!--@(\w+)((?:\s+\w+="[^"]*")*)\s*-->/g, (_, name, attrs) => {
          let out = readFileSync(resolve(dir, `${name}.html`), 'utf8')
          const vars = {}
          attrs.replace(/(\w+)="([^"]*)"/g, (m, k, v) => { vars[k] = v })
          return out.replace(/\{\{(\w+)\}\}/g, (m, k) => vars[k] ?? '')
        })
      },
    },
  }
}

export default defineConfig({
  plugins: [partials()],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: Object.fromEntries(
        [['main', 'index.html'], ['pricing', 'pricing/index.html'], ['customers', 'customers/index.html'], ['lost', '404.html']]
          .map(([k, f]) => [k, resolve(import.meta.dirname, f)])
          .filter(([, f]) => existsSync(f)),
      ),
    },
  },
})
