# Changesets

Each change to a package says how it bumps the package's version: `pnpm release:note` writes one here, `pnpm
release:empty` an empty one for changes to docs or CI only. On main, the release workflow applies them (versions and
changelogs) and builds the image of every deployable (the API, the app, the migrations) whose version is ahead of its
tag in `helm-charts/mathemon/values.yaml`. See [Changesets](https://github.com/changesets/changesets).
