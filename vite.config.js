import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { FAQ } from './src/faq.js'

// Puts the FAQ into the HTML as structured data so search engines can read it without JavaScript.
const faqSchema = () => ({
  name: 'faq-schema',
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      }),
      injectTo: 'head',
    },
  ],
})

// base './' makes the build work from any GitHub Pages sub-path (username.github.io/repo-name/)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), faqSchema()],
})
