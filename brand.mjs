#!/usr/bin/env node
/**
 * Hit Cap branding for the WoWSims Forever source. Run from the WoWSims checkout before building:
 *   node ../wowdash/brand.mjs
 *
 * Every change is a targeted find-and-replace, so WoWSims updates elsewhere never conflict.
 * If WoWSims moves something we look for, that change is skipped with a warning (the build
 * still succeeds, just with that bit unbranded) and the summary shows what to update here.
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RECIPE_DIR = dirname(fileURLToPath(import.meta.url));

// ---- Settings ------------------------------------------------------------------
const SITE_NAME = "Hit Cap";
// The WoW Keep, Hit Cap's Discord.
const DISCORD_URL = process.env.WOWDASH_DISCORD_URL || "https://discord.gg/KK63uWuY7U";
// Where "source code" points: our build recipe (MIT: the source of what we serve, credited to WoWSims).
const SOURCE_URL = "https://github.com/therealjonvh/wowdash-sim";
// The third toolbar link (WoWSims' Patreon spot): back to Hit Cap. Relative, so it works on any domain.
const SITE_HOME = "/";

// Hit Cap palette (src/styles/global.css on the site). theme/hitcap-theme.css sets the rest.
const COLORS = {
  "--color-background": "#0a0c10",
  "--color-surface": "#11151c",
  "--color-surface-border": "#262e3d",
  "--color-brand": "#f2b83b",
  "--color-primary": "#f2b83b",
  "--color-primary-foreground": "#0a0c10",
  "--color-primary-disabled-foreground": "#0a0c10",
  "--color-link": "#c9d1df",
};

// ---- Helpers --------------------------------------------------------------------
let applied = 0;
const missed = [];

function edit(file, label, fn) {
  if (!existsSync(file)) {
    missed.push(`${label} (${file} not found)`);
    return;
  }
  const before = readFileSync(file, "utf8");
  const after = fn(before);
  if (after === before) {
    missed.push(`${label} (${file})`);
    return;
  }
  writeFileSync(file, after);
  applied++;
}

/** Replace a literal string once; leave the text unchanged if it isn't there. */
const swap = (from, to) => (s) => (s.includes(from) ? s.replace(from, to) : s);
const swapAll = (from, to) => (s) => s.split(from).join(to);
const chain = (...fns) => (s) => fns.reduce((acc, f) => f(acc), s);

// ---- 1. Colors ------------------------------------------------------------------
edit("ui/styles/theme/colors.css", "colors", (s) => {
  for (const [token, value] of Object.entries(COLORS)) {
    s = s.replace(new RegExp(`(${token.replace(/-/g, "\\-")}:\\s*)[^;]+;`), `$1${value};`);
  }
  return s;
});

// ---- 2. Names and texts (English; other languages keep WoWSims' wording) ---------
edit("assets/locales/en/translation.json", "titles and texts", chain(
  swap('"title": "WoWSims - Forever"', `"title": "${SITE_NAME} Sim · Forever"`),
  swap('"title": "WoWSims - WoW Forever DPS & Gear Simulators"', `"title": "${SITE_NAME} · WoW Forever DPS & Gear Simulators"`),
  swap('"title": "Welcome to WoWSims"', `"title": "Welcome to the ${SITE_NAME} sim"`),
  swap('"discord": "Join us on Discord"', '"discord": "Join The WoW Keep on Discord"'),
  swap('"github": "Contribute on GitHub"', `"github": "Source code (built on the open-source WoWSims engine)"`),
  swap('"patreon": "Support us on Patreon"', `"patreon": "Back to ${SITE_NAME}"`),
));

// ---- 3. Links: our Discord and source; no Patreon, bug tracker or app download ---
edit("ui/sim/constants/other.ts", "links", chain(
  (s) => s.replace(/export const DISCORD_URL = '[^']*';/, `export const DISCORD_URL = '${DISCORD_URL}';`),
  (s) => s.replace(/export const ISSUES_REPO: string = [^;]+;/, "export const ISSUES_REPO: string = '';"),
  // Toolbar links: our Discord, our source code, and Hit Cap itself in the third (labelled) spot,
  // where WoWSims has Patreon. Keep three entries in this order: their tests read SOCIALS[0..2].
  (s) => s.replace(
    /export const SOCIALS = \[[\s\S]*?\] as const;/,
    `export const SOCIALS = [
	{ key: 'discord', href: DISCORD_URL, className: 'ui-social-link', icon: 'discord', tooltip: 'info.discord' },
	{ key: 'github', href: '${SOURCE_URL}', className: 'ui-social-link', icon: 'github', tooltip: 'info.github' },
	{
		key: 'patreon',
		href: '${SITE_HOME}',
		className: 'ui-social-link',
		icon: 'battle-net',
		tooltip: 'info.patreon',
		label: ' ${SITE_NAME}',
	},
] as const;`,
  ),
));

// The "download the desktop sim" button and pop-up point at WoWSims' own app releases.
edit("ui/app/header/SimToolbar/SimToolbar.tsx", "toolbar download button",
  swap("{!isNative() && <ToolbarItem href={REPO_RELEASES_URL}", "{false && !isNative() && <ToolbarItem href={REPO_RELEASES_URL}"));
edit("ui/app/NoticeNativeSim.tsx", "download pop-up",
  swap("if (!ready || sim.isNative || isDevMode() || hasSeenNotice) return;", "if (true || !ready || sim.isNative || isDevMode() || hasSeenNotice) return;"));

// ---- 4. Page metadata: point search engines and link previews at our site, not wowsims.com --
// WOWDASH_SITE_ORIGIN = the live site, e.g. https://hitcap.co (no trailing slash). Until the site has
// its domain, links are left relative (/forever/...), which still keeps them off wowsims.com.
const ORIGIN = (process.env.WOWDASH_SITE_ORIGIN || "").replace(/\/$/, "");
edit("tools/vite/spec_pages.mts", "canonical links on spec pages",
  (s) => s.replace(/const SITE_ORIGIN = '[^']*';/, `const SITE_ORIGIN = '${ORIGIN}';`));
for (const page of ["ui/index.html", "ui/index_template.html"]) {
  edit(page, `metadata in ${page}`, chain(
    swapAll("https://www.wowsims.com", ORIGIN),
    swapAll("<title>WoWSims", `<title>${SITE_NAME}`),
  ));
}
// The landing page's structured data describes WoWSims' own site; drop it.
edit("ui/index.html", "landing structured data",
  (s) => s.replace(/[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>[ \t]*\r?\n/, ""));

// ---- 5. Hit Cap theme: fonts, panels, tabs, buttons, tables, background pictures ------
// theme/hitcap-theme.css is copied in and imported after every WoWSims stylesheet (not in a layer,
// so it wins). Styling only: no layout changes.
copyFileSync(join(RECIPE_DIR, "theme", "hitcap-theme.css"), "ui/styles/hitcap-theme.css");
edit("ui/styles/main.css", "theme import", (s) => {
  if (s.includes("hitcap-theme.css")) return s;
  const imports = [...s.matchAll(/^@import [^\n]*;[ \t]*$/gm)];
  if (!imports.length) return s;
  const last = imports[imports.length - 1];
  const at = last.index + last[0].length;
  return s.slice(0, at) + "\n\n/* Hit Cap theme (brand.mjs) */\n@import './hitcap-theme.css';" + s.slice(at);
});

// Same fonts as the site (Barlow Condensed headings, Inter body, JetBrains Mono numbers), and the Hit Cap icon.
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
\t\t<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
\t\t<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@400;700&display=swap" />
\t</head>`;
for (const page of ["ui/index.html", "ui/index_template.html"]) {
  edit(page, `fonts and icon in ${page}`, chain(
    (s) => (s.includes("fonts.googleapis.com") ? s : s.replace("</head>", FONTS)),
    (s) => s.replace(/<link rel="icon"[^>]*\/>/, '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />'),
  ));
}

console.log(`Hit Cap branding: ${applied} file(s) changed.`);
if (missed.length) {
  console.log(`::warning::Branding skipped (WoWSims changed these spots; update brand.mjs): ${missed.join("; ")}`);
}
