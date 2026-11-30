# Patches

Changes to WoWSims' source that the build applies, in name order (`0001-...patch`, `0002-...patch`).
Make one with `git diff > patches/0001-short-name.patch` in a WoWSims checkout.

Keep them small: each weekly build applies them to the newest WoWSims code, and a patch that no longer
fits stops the build (the site keeps serving the last good one) until it is updated.

Most outside links (Wowhead icons and tooltips, analytics) are removed after the build by the Hit Cap
site's `scripts/fetch-sims.mjs`, not here, so WoWSims updates rarely break anything.
