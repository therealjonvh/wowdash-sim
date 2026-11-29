# WoWDash Forever sim

The WoW: Forever DPS simulator that runs on WoWDash, built from the open-source
[WoWSims](https://github.com/wowsims/forever) project (MIT licensed, © wowsims team;
see `WOWSIMS-LICENSE`).

This branch (`wowdash`) holds only our build recipe, not a copy of their code:

- `brand.mjs` puts WoWDash's colors, name and links on it (targeted find-and-replace, so WoWSims
  updates don't conflict; anything it can't find shows as a warning on the build).
- `.github/workflows/build.yml` checks out the newest WoWSims source every Monday (or on demand),
  applies `patches/`, builds it with icons decoded from Blizzard's game files, and publishes
  `forever.tar.gz` on the **latest** release.
- The WoWDash site (`npm run sims:fetch`) downloads that file, swaps the remaining outside
  links for our own (Blizzard icons, our tooltips, our character lookup) and serves it at `/forever/`.

Build on demand: Actions → Build WoWDash sim → Run workflow (optionally a WoWSims commit to pin).
