#!/usr/bin/env node
/**
 * Hit Cap branding for a WoWSims source checkout (Forever, Mists of Pandaria, ...). Run from that checkout
 * before building, with HITCAP_VERSION set (default: forever):
 *   HITCAP_VERSION=mop node ../wowdash/brand.mjs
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

// One entry per WoWSims game version we build. `theme/versions/<theme>.css` holds that version's palette.
// forever is the original setup; every other version only adds to it.
const VERSIONS = {
  forever: { theme: "forever", label: "Forever", legacy: false },
  mop: { theme: "mop", label: "Mists of Pandaria", legacy: false },
  tbc: { theme: "tbc", label: "The Burning Crusade", legacy: false },
};
const VERSION = process.env.HITCAP_VERSION || "forever";
if (!VERSIONS[VERSION]) {
  console.error(`Unknown HITCAP_VERSION "${VERSION}". Known: ${Object.keys(VERSIONS).join(", ")}`);
  process.exit(1);
}
const V = VERSIONS[VERSION];
const IS_FOREVER = VERSION === "forever";
// The WoW Keep, Hit Cap's Discord.
const DISCORD_URL = process.env.WOWDASH_DISCORD_URL || "https://discord.gg/KK63uWuY7U";
// Where "source code" points: our build recipe (MIT: the source of what we serve, credited to WoWSims).
const SOURCE_URL = "https://github.com/therealjonvh/wowdash-sim";
// The third toolbar link (WoWSims' Patreon spot): back to Hit Cap. Relative, so it works on any domain.
const SITE_HOME = `/${VERSION}/sims`; // the sim is its own page now, so "Hit Cap" leads back to that version's sim picker
// FontAwesome name for that link's icon: Forever has a Battle.net glyph, Mop only ships a fixed icon list.
const HOME_ICON = IS_FOREVER ? "battle-net" : "globe";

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
  // Other versions: "WoWSims - <name>" becomes "Hit Cap Sim · <name>" (Forever's titles are handled above).
  (s) => (IS_FOREVER ? s : s.replace(/"title": "WoWSims - ([^"]+)"/g, `"title": "${SITE_NAME} Sim · $1"`)),
  (s) => (IS_FOREVER ? s : s.replace(/Welcome to WoWSims - ([^!"]+)!/g, `Welcome to the ${SITE_NAME} sim for $1!`)),
));

// Mists of Pandaria's landing page (the page before you pick a spec): our name, logo and links, no Patreon.
if (!IS_FOREVER) {
  edit("assets/locales/en/translation.json", "landing header texts", chain(
    swap('"wowsims": "WoWSims"', `"wowsims": "${SITE_NAME}"`),
    swap('"supportDevs": "Support our devs"', `"supportDevs": "Back to ${SITE_NAME}"`),
  ));
  edit("ui/app/landing/LandingHeader.tsx", "landing header links and logo", chain(
    (s) => s.replace(/[ \t]*<img className="mr-4 w-24 max-md:w-12" src="\/[a-z]+\/assets\/img\/WoW-Simulator-Icon\.png" alt="" \/>\r?\n/, ""),
    (s) => s.replace(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g, DISCORD_URL),
    swap('href="https://github.com/wowsims/mop"', `href="${SOURCE_URL}"`),
    swap('href="https://patreon.com/wowsims"\n\t\t\t\t\t\t\t\ttarget="_blank"\n\t\t\t\t\t\t\t\trel="noreferrer"', `href="${SITE_HOME}"`),
    swap('<Icon name="patreon" style="brands" size="2x" className="mr-2" />', '<Icon name="globe" size="2x" className="mr-2" />'),
  ));
}

// Forever's landing page: our name and no WoWSims logo in the brand spot, linking back to Hit Cap;
// no CurseForge install / Patreon badges (the Discord and source links are ours, from constants below).
if (IS_FOREVER) {
  edit("assets/locales/en/translation.json", "landing brand name", swap('"wowsims": "WoWSims"', `"wowsims": "${SITE_NAME}"`));
  edit("ui/app/landing/LandingBrand.tsx", "landing brand", chain(
    (s) => s.replace(/[ \t]*<img className="ui-landing-brand-logo"[^\n]*\n/, ""),
    swap("href={WOWSIMS_URL}", "href={`/${'forever'}/sims`} target=\"_top\""),
  ));
  edit("ui/app/landing/LandingHeader.tsx", "landing header badges", chain(
    (s) => s.replace(/[ \t]*<Button href=\{ADDON_URL\}[\s\S]*?<\/Button>\r?\n/, ""),
    (s) => s.replace(/[ \t]*<Button href=\{PATREON_URL\}[\s\S]*?<\/Button>\r?\n/, ""),
  ));
}

// Forever's tour pop-up: the WoWSims crossed swords above "Welcome" become a Hit Cap wordmark.
if (IS_FOREVER) {
  edit("ui/app/SimOnboarding/SimOnboarding.tsx", "tour logo", swap(
    `<img className="size-16 self-center" src={LOGO} alt="" data-testid="tour-logo" />`,
    `<div className="self-center text-4xl font-bold uppercase tracking-wider" style={{ fontFamily: "'Barlow Condensed', sans-serif", lineHeight: 1 }} aria-hidden="true" data-testid="tour-logo">Hit<span style={{ color: '#007ea6' }}>Cap</span></div>`,
  ));
}

// ---- 3. Links: our Discord and source; no Patreon, bug tracker or app download ---
edit("ui/sim/constants/other.ts", "links", chain(
  (s) => s.replace(/export const DISCORD_URL = '[^']*';/, `export const DISCORD_URL = '${DISCORD_URL}';`),
  // Older-style files hard-code the Discord link inside SOCIALS; the block below replaces it either way.
  (s) => s.replace(/export const ISSUES_REPO: string = [^;]+;/, "export const ISSUES_REPO: string = '';"),
  // Toolbar links: our Discord, our source code, and Hit Cap itself in the third (labelled) spot,
  // where WoWSims has Patreon. Keep three entries in this order: their tests read SOCIALS[0..2].
  (s) => s.replace(
    /export const SOCIALS = \[[\s\S]*?\] as const;/,
    `export const SOCIALS = [
	{ key: 'discord', href: '${DISCORD_URL}', className: 'ui-social-link', icon: 'discord', tooltip: 'info.discord' },
	{ key: 'github', href: '${SOURCE_URL}', className: 'ui-social-link', icon: 'github', tooltip: 'info.github' },
	{
		key: 'patreon',
		href: '${SITE_HOME}',
		className: 'ui-social-link',
		icon: '${HOME_ICON}',
		tooltip: 'info.patreon',
		label: ' ${SITE_NAME}',
	},
] as const;`,
  ),
));

// The "download the desktop sim" button and pop-up point at WoWSims' own app releases.
edit("ui/app/header/SimToolbar/SimToolbar.tsx", "toolbar download button",
  swap("{!isNative() && <ToolbarItem href={REPO_RELEASES_URL}", "{false && !isNative() && <ToolbarItem href={REPO_RELEASES_URL}"));
// Mists of Pandaria shows a bug-report button that points at WoWSims' issue tracker (Forever hides it through ISSUES_REPO).
if (!IS_FOREVER) {
  edit("ui/app/header/SimToolbar/SimToolbar.tsx", "toolbar bug-report button",
    swap("<ToolbarItem href={REPO_CHOOSE_NEW_ISSUE_URL} icon=\"bug\" tooltip={i18n.t('info.bug_report')} />",
         "{false && <ToolbarItem href={REPO_CHOOSE_NEW_ISSUE_URL} icon=\"bug\" tooltip={i18n.t('info.bug_report')} />}"));
}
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
// theme/hitcap-theme.css (shared) plus theme/versions/<version>.css (that game version's palette and
// backdrop) are copied in as one file and imported after every WoWSims stylesheet (not in a layer,
// so it wins). Styling only: no layout changes.
{
  const base = readFileSync(join(RECIPE_DIR, "theme", "hitcap-theme.css"), "utf8");
  const versionFile = join(RECIPE_DIR, "theme", "versions", `${V.theme}.css`);
  if (!existsSync(versionFile)) missed.push(`version palette (${versionFile} not found)`);
  const palette = existsSync(versionFile) ? readFileSync(versionFile, "utf8") : "";
  writeFileSync("ui/styles/hitcap-theme.css", `${base}\n\n/* ---- ${V.label} palette ---- */\n${palette}`);
}
// Forever's entry stylesheet is main.css; Mop's is style.css.
const ENTRY_CSS = ["ui/styles/main.css", "ui/styles/style.css"].find((f) => existsSync(f)) || "ui/styles/main.css";
edit(ENTRY_CSS, "theme import", (s) => {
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
\t\t<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Cinzel:wght@600;700&family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@400;700&family=Marcellus&display=swap" />
\t</head>`;
for (const page of ["ui/index.html", "ui/index_template.html"]) {
  edit(page, `fonts and icon in ${page}`, chain(
    (s) => (s.includes("fonts.googleapis.com") ? s : s.replace("</head>", FONTS)),
    (s) => s.replace(/<link rel="icon"[^>]*\/>/, '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />'),
  ));
}

console.log(`Hit Cap branding (${VERSION}): ${applied} file(s) changed.`);
if (missed.length) {
  console.log(`::warning::Branding skipped (WoWSims changed these spots; update brand.mjs): ${missed.join("; ")}`);
}
