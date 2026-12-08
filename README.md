# Hit Cap sims

The WoW DPS simulators that run on Hit Cap (Forever, Mists of Pandaria, more to come), built from the open-source
[WoWSims](https://github.com/wowsims) projects (MIT licensed, © wowsims team;
see `WOWSIMS-LICENSE`).

This branch (`wowdash`) holds only our build recipe, not a copy of their code:

- `brand.mjs` puts Hit Cap's colors, name and links on it (targeted find-and-replace, so WoWSims
  updates don't conflict; anything it can't find shows as a warning on the build).
- `.github/workflows/build.yml` checks out the newest WoWSims source every Monday (or on demand),
  applies `patches/`, builds it with icons decoded from Blizzard's game files, and publishes
  one `<version>.tar.gz` per game version (`forever.tar.gz`, `mop.tar.gz`) on the **latest** release. Each version
  is its own job, so one failing never stops the others.
- The Hit Cap site (`npm run sims:fetch`) downloads that file, swaps the remaining outside
  links for our own (Blizzard icons, our tooltips, our character lookup) and serves it at `/forever/`.

Build on demand: Actions → Build Hit Cap sim → Run workflow (pick a version or all; optionally a WoWSims commit to pin).

## Theme

`theme/hitcap-theme.css` restyles the sim (fonts, colors, panels, tabs, buttons, tables, scrollbars)
and adds background pictures. `brand.mjs` copies it in and imports it last. Styling only, no layout
changes. Pictures live on the Hit Cap site in `public/hitcap/bg/` (`default.webp`, plus optional
`<class>.webp` such as `mage.webp`); a missing picture is skipped.

## Game versions and their look

`brand.mjs` reads `HITCAP_VERSION` (set by the workflow) and applies the same branding to every version.
Each version gets its own palette and backdrop from `theme/versions/<name>.css` (appended to the shared
theme): Forever and TBC fel green, Classic Era parchment gold, Season of Discovery arcane teal, Wrath ice blue,
Cataclysm ember orange, Mists of Pandaria jade. The colors are our own picks inspired by each version's logo and
key art; no Blizzard art is used. Optional version pictures go on the site at `public/hitcap/bg/<name>.webp`.

Adding a version: add it to `VERSIONS` in `brand.mjs`, add `theme/versions/<name>.css`, and add a line to the
`plan` job in the workflow. Cata, wotlk, classic, sod and tbc use an older WoWSims codebase and need their own
branding spots before they can be added.
