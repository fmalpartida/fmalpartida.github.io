// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

const site = 'https://fmalpartida.github.io';
const app = `${site}/reloading-tracker/`;
const repo = 'https://github.com/fmalpartida/reloading-tracker';

// https://astro.build/config
export default defineConfig({
  site,
  integrations: [
    starlight({
      title: 'Reloading Tracker',
      description:
        'Reloading app for handloaders: loads, charge workups, lot labels, range logs, target analysis, chronograph imports and cost per round. Web and desktop.',
      logo: { src: './src/assets/logo.svg' },
      favicon: '/favicon.svg',
      customCss: ['./src/styles/custom.css'],
      social: [
        { icon: 'heart', label: 'Support with PayPal', href: 'https://paypal.me/pacomalpartida' },
        { icon: 'github', label: 'GitHub', href: repo },
      ],
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}/og-image.png?v=2` } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Reloading Tracker: from the bench to the range. Try it in your browser or download the desktop app.' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: `${site}/og-image.png?v=2` } },
      ],
      sidebar: [
        {
          label: 'Get the app',
          items: [
            { label: 'Try the web app', link: app, attrs: { target: '_blank', rel: 'noopener' } },
            { label: 'Download for desktop', link: `${repo}/releases/latest`, attrs: { target: '_blank', rel: 'noopener' } },
            { label: 'Support with PayPal', link: 'https://paypal.me/pacomalpartida', attrs: { target: '_blank', rel: 'noopener' } },
          ],
        },
        { label: 'User guide', items: [{ autogenerate: { directory: 'guide' } }] },
      ],
      lastUpdated: false,
      pagination: true,
    }),
  ],
});
