// Builds the guide pages from the Reloading Tracker README.
//
// README.md stays the single source of truth. This script splits it at each
// numbered "## N. Title" section into one page under src/content/docs/guide/,
// rewrites in-page anchors to point at the right page, and copies the images.
//
// Source folder: $GUIDE_DIR, or ../reloading-tracker-guide when unset.
// The output folders are generated: do not edit them by hand.

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guideDir = resolve(root, process.env.GUIDE_DIR ?? '../reloading-tracker-guide');
const outDir = join(root, 'src/content/docs/guide');
const imgOut = join(root, 'public/images');
const repoUrl = 'https://github.com/fmalpartida/reloading-tracker';

// Search-friendly slug, title and description for each numbered README section.
// A section missing here still gets a page, with a slug and description derived from it.
const PAGES = {
  1: { slug: 'overview', title: 'Overview and recommended workflow',
    description: 'How Reloading Tracker fits together: the recommended reloading workflow from components and loads to the journal, lot labels, range log and performance.' },
  2: { slug: 'my-ammo', title: 'My Ammo: loads, factory ammo and charge workup',
    description: 'Build reloads from your components with a live cost per round, track factory ammo, and run charge workups (charge ladders) for load development.' },
  3: { slug: 'components', title: 'My Components: powder, primers, bullets and brass',
    description: 'Keep a reloading component inventory: powders, primers, bullets, brass and shotshell parts with price, stock on hand and lot numbers.' },
  4: { slug: 'firearms', title: 'Firearms registry',
    description: 'Record each firearm with caliber, barrel, twist rate and optic, track rounds fired, and print a firearm datasheet.' },
  5: { slug: 'journal', title: 'Reloading journal and lot labels',
    description: 'Log every reloading session with its own lot number, track rounds remaining, and print traceable ammo box labels.' },
  6: { slug: 'range-log', title: 'Range log and chronograph imports',
    description: 'Log range sessions with velocity and group data, import chronograph sessions directly (Garmin Xero), star the best sessions and print field sheets.' },
  7: { slug: 'targets', title: 'Target analysis and target generator',
    description: 'Mark bullet impacts on a target photo to get group size, mean radius and CEP50, and print your own targets with lot labels and QR codes.' },
  8: { slug: 'performance', title: 'Performance: compare loads',
    description: 'Compare every load you have fired side by side: velocity, extreme spread, standard deviation and group size across range sessions.' },
  9: { slug: 'cost-analysis', title: 'Cost analysis and break-even',
    description: 'See when your reloading equipment pays for itself: break-even analysis of reloads against factory ammo cost per round.' },
  10: { slug: 'cost-comparison', title: 'Cost comparison: reloads vs factory ammo',
    description: 'Compare the cost per round of your reloads against factory ammunition, including taxes and fees.' },
  11: { slug: 'guided-tour', title: 'Guided tour',
    description: 'Take the built-in guided tour of Reloading Tracker to learn each tab step by step.' },
  12: { slug: 'settings', title: 'Settings and About',
    description: 'Units, defaults and other Reloading Tracker settings, and where to find the version and download links.' },
  13: { slug: 'import-export', title: 'Import and export',
    description: 'Back up your reloading data and move loads, components, journal, range log, firearms and targets between the web and desktop apps.' },
  14: { slug: 'tips', title: 'Tips and notes',
    description: 'Tips for getting the most out of Reloading Tracker at the bench and at the range.' },
};

const readme = readFileSync(join(guideDir, 'README.md'), 'utf8');
const lines = readme.split('\n');
const version = readme.match(/version (\d+\.\d+\.\d+)/i)?.[1];

// ---- Pass 1: find the sections and every heading's GitHub anchor ----------
const globalSlugger = new GithubSlugger();
const sections = []; // { num, heading, start, end, page }
const anchorMap = new Map(); // GitHub anchor -> { page, local }
let safety = null; // { start, end }
let current = null;
let inFence = false;

const headingText = (raw) => raw.replace(/<[^>]+>/g, '').replace(/[*_`]/g, '').trim();

lines.forEach((line, i) => {
  if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
  if (inFence) return;
  const m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
  if (!m) return;
  const [, hashes, text] = m;
  const anchor = globalSlugger.slug(headingText(text));

  if (hashes.length <= 2) {
    if (current) current.end = i;
    if (safety && safety.end == null) safety.end = i;
    current = null;
    const num = hashes.length === 2 && text.match(/^(\d+)\.\s+(.*)$/);
    if (num) {
      const n = Number(num[1]);
      const cfg = PAGES[n] ?? {};
      const slug = cfg.slug ?? new GithubSlugger().slug(headingText(num[2]));
      current = {
        num: n, heading: num[2].trim(), start: i + 1, end: lines.length,
        page: { slug, title: cfg.title ?? headingText(num[2]), description: cfg.description, slugger: new GithubSlugger() },
      };
      sections.push(current);
      anchorMap.set(anchor, { page: slug, local: null });
    } else if (/safety disclaimer/i.test(text)) {
      safety = { start: i + 1, end: null };
      anchorMap.set(anchor, { page: 'safety', local: null });
    }
    return;
  }
  if (current) {
    anchorMap.set(anchor, { page: current.page.slug, local: current.page.slugger.slug(headingText(text)) });
  }
});
if (safety && safety.end == null) safety.end = lines.length;
if (!sections.length) throw new Error(`No "## 1. Title" sections found in ${guideDir}/README.md`);

// ---- Pass 2: rewrite one block of README lines into page Markdown ----------
const linkFor = (anchor) => {
  const hit = anchorMap.get(anchor);
  if (!hit) { console.warn(`sync-guide: no heading for link #${anchor}`); return `/guide/overview/`; }
  return `/guide/${hit.page}/${hit.local ? `#${hit.local}` : ''}`;
};

function rewrite(block) {
  let fence = false;
  return block
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return line; }
      if (fence) return line;
      // Promote headings one level: the page title is the old "##".
      line = line.replace(/^(#{3,6})(\s)/, (_, h, s) => h.slice(1) + s);
      // Markdown links and images.
      line = line.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g, (all, bang, text, url, title = '') => {
        if (/^(https?:|mailto:)/.test(url)) return all;
        if (url.startsWith('#')) return `${bang}[${text}](${linkFor(url.slice(1))}${title})`;
        const clean = url.replace(/^\.\//, '');
        if (clean.startsWith('images/')) return `${bang}[${text}](/${clean}${title})`;
        return `${bang}[${text}](${repoUrl}/blob/main/${clean}${title})`;
      });
      // HTML src/href attributes.
      line = line.replace(/\b(src|href)="(\.\/)?(images\/[^"]+)"/g, (_, attr, _dot, path) => `${attr}="/${path}"`);
      line = line.replace(/\bhref="#([^"]+)"/g, (_, a) => `href="${linkFor(a)}"`);
      return line;
    })
    .join('\n')
    .replace(/^\s*---\s*$/gm, '') // README section dividers
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const firstParagraph = (md) =>
  md.split('\n\n').find((p) => p && !/^[#!<|>\-*]/.test(p.trim()))?.replace(/\s+/g, ' ').replace(/[*_`[\]]|\(\/[^)]*\)/g, '').slice(0, 155);

const yaml = (s) => JSON.stringify(s ?? '');

// Closing note on every guide page, as in the README.
const SUPPORT_NOTE = `:::tip[Support Reloading Tracker]
If Reloading Tracker has saved you time at the bench or helped you replace a spreadsheet, consider [buying a coffee with PayPal](https://paypal.me/pacomalpartida). It supports the new features and bug fixes that keep the app improving.

[![Support via PayPal](https://img.shields.io/badge/Donate-PayPal-0070ba?logo=paypal&logoColor=white)](https://paypal.me/pacomalpartida)
:::`;

const SAFETY_ASIDE = `:::caution[Do not use the load data shown in this guide]
Charges, bullet weights and lengths in screenshots and examples are for illustration only. Always use published data from powder and bullet makers or a reloading manual. [Read the safety notice](/guide/safety/).
:::`;

// ---- Write the pages -------------------------------------------------------
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const s of sections) {
  const body = rewrite(lines.slice(s.start, s.end));
  const description = s.page.description ?? firstParagraph(body) ?? s.page.title;
  const versionNote = s.num === 1 && version ? `\n\n*This guide covers Reloading Tracker ${version}.*` : '';
  writeFileSync(
    join(outDir, `${s.page.slug}.md`),
    `---
title: ${yaml(s.page.title)}
description: ${yaml(description)}
sidebar:
  order: ${s.num}
  label: ${yaml(s.heading)}
---

<!-- Generated from the Reloading Tracker README by scripts/sync-guide.mjs. Edit the README, not this file. -->

${SAFETY_ASIDE}${versionNote}

${body}

${SUPPORT_NOTE}
`,
  );
}

if (safety) {
  const body = rewrite(lines.slice(safety.start, safety.end)).replace(/^>\s?/gm, '');
  writeFileSync(
    join(outDir, 'safety.md'),
    `---
title: "Reloading safety notice"
description: "Do not use the load data shown in the Reloading Tracker guide. Always build loads from published data from powder and bullet makers or a reloading manual."
sidebar:
  order: 0
  label: "Safety notice"
---

<!-- Generated from the Reloading Tracker README by scripts/sync-guide.mjs. Edit the README, not this file. -->

:::danger
${body}
:::
`,
  );
}

// ---- Images ----------------------------------------------------------------
rmSync(imgOut, { recursive: true, force: true });
if (existsSync(join(guideDir, 'images'))) cpSync(join(guideDir, 'images'), imgOut, { recursive: true });

console.log(`sync-guide: ${sections.length} pages${safety ? ' + safety' : ''} from ${guideDir}${version ? ` (v${version})` : ''}`);
