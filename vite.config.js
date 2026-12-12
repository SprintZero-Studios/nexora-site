import { resolve } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { defineConfig } from 'vite'

// Tiny include plugin: <!--@name key="value"--> pulls src/partials/name.html
// and fills {{key}} holes, so nav and footer live in one place.
// Link previews need absolute URLs. On Vercel this follows the project's
// production domain, so a custom domain is picked up without a code change.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || 'nexora-site-khaki.vercel.app'}`

function partials() {
  const dir = resolve(import.meta.dirname, 'src/partials')
  return {
    name: 'nexora-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = ctx.path.replace(/index\.html$/, '').replace(/(.)\/$/, '$1')
        html = html.replace(
          '<meta property="og:image" content="/img/og.jpg">',
          `<meta property="og:image" content="${SITE}/img/og.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:type" content="website">` +
            (page.endsWith('.html') ? '' : `\n<meta property="og:url" content="${SITE}${page}">\n<link rel="canonical" href="${SITE}${page}">`),
        )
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
