# Releasing

Building Blocks ships as git tags with GitHub Releases. Nothing is published to npm (that waits for Chase's go).

- **Every morning** (`.github/workflows/release.yml`, about 4 AM Eastern): if `main` has commits since the last `vX.Y.Z` tag and its `checks` run is green, the workflow tags the head with the next patch version and publishes a Release with generated notes. A red or missing run holds the release until the next morning.
- **By hand:** Actions, release, Run workflow. Pick `minor` or `major` for a breaking change (while on 0.x, a breaking change is a minor). Merge the breaking PR first, then run it.
- **Products** pin a release tag (`git+https://github.com/holroydchase-afk/building-blocks.git#vX.Y.Z`), never a bare commit, and pick up each new release through an automated bump PR that runs the product's own suites (Hearth: `.github/workflows/bb-bump.yml`). A person merges it.
