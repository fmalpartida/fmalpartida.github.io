# fmalpartida.github.io

Website for [Reloading Tracker](https://github.com/fmalpartida/reloading-tracker): a landing page and the user guide, published at https://fmalpartida.github.io/. The web app itself lives at https://fmalpartida.github.io/reloading-tracker/ and is published separately.

Built with [Astro Starlight](https://starlight.astro.build).

## Where the content comes from

- **Landing page:** [src/content/docs/index.mdx](src/content/docs/index.mdx), written by hand.
- **User guide:** generated from the `README.md` and `images/` of the reloading-tracker repo by [scripts/sync-guide.mjs](scripts/sync-guide.mjs). Each numbered `## N. Title` section becomes one page under `/guide/`. **Edit the README, not the generated pages.** Page titles and search descriptions are set in the `PAGES` table at the top of the script.

## Local preview

```sh
npm install
npm run dev        # syncs the guide from ../reloading-tracker-guide, then serves on http://localhost:4321
```

Set `GUIDE_DIR` to read the README from somewhere else.

## Publishing

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) builds and deploys on every push to `main`, once a day (to pick up README changes), and on demand from **Actions → Build and deploy site → Run workflow**.
