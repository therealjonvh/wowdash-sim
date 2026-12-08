#!/usr/bin/env node
/**
 * Hit Cap branding for the OLDER WoWSims interface (Cataclysm, Wrath, Classic, Season of Discovery, TBC).
 * Those repos use Bootstrap + SCSS, so they need their own script. Run from the checkout before building:
 *   HITCAP_VERSION=cata node ../wowdash/brand-legacy.mjs
 *
 * Same rules as brand.mjs: targeted find-and-replace only. A spot WoWSims moved is skipped with a warning
 * (the build still succeeds, that bit is just unbranded).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RECIPE_DIR = dirname(fileURLToPath(import.meta.url));
const SITE_NAME = "Hit Cap";
const LABELS = { cata: "Cataclysm", wotlk: "Wrath of the Lich King", classic: "Classic", sod: "Season of Discovery", tbc: "The Burning Crusade" };
const VERSION = process.env.HITCAP_VERSION || "";
if (!LABELS[VERSION]) {
  console.error(`Unknown HITCAP_VERSION "${VERSION}". Known: ${Object.keys(LABELS).join(", ")}`);
  process.exit(1);
}
const DISCORD_URL = process.env.WOWDASH_DISCORD_URL || "https://discord.gg/KK63uWuY7U";
const SITE_HOME = `/${VERSION}/sims`; // back to that version's sim picker
const SOURCE_URL = "https://github.com/therealjonvh/wowdash-sim";
const ORIGIN = (process.env.WOWDASH_SITE_ORIGIN || "").replace(/\/$/, "");

let applied = 0;
const missed = [];
function edit(file, label, fn) {
  if (!existsSync(file)) return missed.push(`${label} (${file} not found)`);
  const before = readFileSync(file, "utf8");
  const after = fn(before);
  if (after === before) return missed.push(`${label} (${file})`);
  writeFileSync(file, after);
  applied++;
}
// Same edit, but the file is .tsx in some repos and .ts in others.
function editFirst(files, label, fn) {
  const file = files.find((f) => existsSync(f)) ?? files[0];
  return edit(file, label, fn);
}
const swap = (from, to) => (s) => (s.includes(from) ? s.replace(from, to) : s);
const chain = (...fns) => (s) => fns.reduce((acc, f) => f(acc), s);

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
\t\t<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
\t\t<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Cinzel:wght@600;700&family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@400;700&family=Marcellus&display=swap" />`;

// 1. Names: "WoWSims - Cataclysm" becomes "Hit Cap Sim · Cataclysm".
const rename = (s) => s.replace(/WoWSims - ([A-Za-z][^<"'`!]*)/g, `${SITE_NAME} Sim · $1`);
editFirst(["ui/core/components/sim_title_dropdown.tsx", "ui/core/components/sim_title_dropdown.ts"], "sim title", rename);
edit("ui/index.html", "landing title and welcome text", chain(
  rename,
  (s) => s.replace("Welcome to Hit Cap Sim · ", `Welcome to the ${SITE_NAME} sim for `),
  (s) => s.replace(/https:\/\/www\.wowsims\.com/g, ORIGIN),
  (s) => s.replace(/[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>[ \t]*\r?\n/, ""),
  // Landing page header: our name and logo, our links, Hit Cap instead of Patreon.
  (s) => s.replace(/[ \t]*<img class="wowsims-logo" src="[^"]*">\r?\n/, ""),
  (s) => s.replace('<h2 class="wowsims-title">WoWSims</h2>', `<h2 class="wowsims-title">${SITE_NAME}</h2>`),
  (s) => s.replace(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g, DISCORD_URL),
  (s) => s.replace(/href="https:\/\/github\.com\/wowsims\/[a-z]+"/, `href="${SOURCE_URL}"`),
  (s) => s.replace(/<a href="https:\/\/patreon\.com\/wowsims" target="_blank" class="nav-link link-alt">\s*<i class="patreon-link fab fa-patreon fa-2x me-2"><\/i>\s*<span class="fs-4 d-md-none d-lg-block">Support our devs<\/span>/,
    `<a href="${SITE_HOME}" class="nav-link link-alt">\n\t\t\t\t\t\t\t\t\t<i class="patreon-link fas fa-globe fa-2x me-2"></i>\n\t\t\t\t\t\t\t\t\t<span class="fs-4 d-md-none d-lg-block">Back to ${SITE_NAME}</span>`),
  // Our theme and fonts on the landing page too.
  (s) => (s.includes("hitcap-theme.css") ? s : s.replace('<link rel="stylesheet" href="/scss/homepage/index.scss">', `<link rel="stylesheet" href="/scss/homepage/index.scss">\n\t\t<link rel="stylesheet" href="/scss/hitcap-theme.css">\n\t\t${FONTS}`)),
));

// 2. Links: our Discord, our source code, and Hit Cap in WoWSims' Patreon spot.
edit("ui/core/components/social_links.tsx", "social links", chain(
  (s) => s.replace(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g, DISCORD_URL),
  swap("href={REPO_URL}", `href="${SOURCE_URL}"`),
  swap("Contribute on GitHub", "Source code (built on the open-source WoWSims engine)"),
  swap('href="https://patreon.com/wowsims" target="_blank"', `href="${SITE_HOME}"`),
  swap("Support us on Patreon", `Back to ${SITE_NAME}`),
  swap('<i className="fab fa-patreon fa-lg" /> Patreon', `<i className="fas fa-globe fa-lg" /> ${SITE_NAME}`),
));
editFirst(["ui/core/individual_sim_ui.tsx", "ui/core/individual_sim_ui.ts"], "discord link", (s) => s.replace(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g, DISCORD_URL));
// The download-the-desktop-app and bug-report buttons point at WoWSims' own releases and issue tracker.
edit("ui/core/components/sim_header.tsx", "toolbar buttons", chain(
  (s) => s.replace(/(\n\s*)this\.addDownloadBinaryLink\(\);/, "$1// Hit Cap: download button hidden (brand-legacy.mjs)"),
  (s) => s.replace(/(\n\s*)this\.addBugReportLink\(\);/, "$1// Hit Cap: bug-report button hidden (brand-legacy.mjs)"),
));

// 3. Theme: our palette + the Bootstrap mapping, linked after WoWSims' own stylesheets.
{
  const legacy = readFileSync(join(RECIPE_DIR, "theme", "legacy.css"), "utf8");
  const versionFile = join(RECIPE_DIR, "theme", "versions", `${VERSION}.css`);
  if (!existsSync(versionFile)) missed.push(`version palette (${versionFile} not found)`);
  const palette = existsSync(versionFile) ? readFileSync(versionFile, "utf8") : "";
  writeFileSync("ui/scss/hitcap-theme.css", `/* ---- ${LABELS[VERSION]} palette ---- */\n${palette}\n\n${legacy}`);
}
edit("ui/index_template.html", "theme and fonts on sim pages", chain(
  (s) => (s.includes("hitcap-theme.css") ? s
    : s.replace(/(<link rel="stylesheet" href="\.\.\/\.\.\/scss\/sims\/@@CLASS@@\/@@SPEC@@\/index\.scss" \/>)/,
        `$1\n\t\t<link rel="stylesheet" href="../../scss/hitcap-theme.css" />\n\t\t${FONTS}`)),
  (s) => s.replace(/<link rel="icon"[^>]*\/>/, '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />'),
  (s) => s.replace(/https:\/\/www\.wowsims\.com/g, ORIGIN),
  (s) => s.replace("<title>WoWSims", `<title>${SITE_NAME}`),
));

console.log(`Hit Cap branding (${VERSION}, older interface): ${applied} file(s) changed.`);
if (missed.length) console.log(`::warning::Branding skipped (WoWSims changed these spots; update brand-legacy.mjs): ${missed.join("; ")}`);
