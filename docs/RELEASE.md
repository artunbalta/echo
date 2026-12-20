# Releasing the `forenod` program

Nothing has been published yet. Everything below is a first time.

## What people get

One program of about 74 MB per platform, compiled with Bun. It needs nothing else on the computer. `npm i -g forenod` fetches a small package that picks the right one.

## Before a release

`.github/workflows/ci.yml` runs on every push to `main` and on every pull request: types, all tests, the API tests once more against a real Postgres, and the production build, on Node 24. It has never run on GitHub yet. Expect the first run to find something that only a Linux machine shows.

Don't release while it is red.

## Build

```
export FORENOD_RELEASE_KEYS="<public half of SIGNING_KEY>[,<the next one>]"
npm test && npm run typecheck
node packages/cli/build.mjs --all      # macOS and Linux, Intel and ARM
```

The keys are built in, so a copied server cannot hand out grants. A build without them trusts the key of the server it signs in to; that is right for `localhost` and wrong for a release.

`--all` has been built only for this Mac so far. Try the other three on real machines: `forenod doctor`, `forenod init`, one question sealed and answered, `forenod uninstall`.

## Sign

macOS: the build is signed for this computer only. For other people, sign with a Developer ID and have Apple notarise it, otherwise macOS warns.

```
codesign --force --options runtime --sign "Developer ID Application: ..." release/forenod-darwin-arm64
xcrun notarytool submit ...
```

## Publish

From CI with npm provenance, not from a laptop. Each platform becomes `@forenod/cli-<platform>`, and `forenod` lists all four as optional dependencies. Until that split is needed, the single package in `release/` works as it is:

```
npm publish release/forenod-<version>.tgz --provenance --access public
```

## The Claude Code plugin

`plugins/` is ready to become the repository `forenod/plugins`. Check it first:

```
claude plugin validate plugins/forenod --strict
claude plugin install forenod --marketplace ./plugins      # try it from the folder
```

Then push the folder and people install it with `claude plugin install forenod --marketplace forenod/plugins`.

## Licences

`LICENSE-cli` (MIT) goes into the npm package by itself. Copy it as `LICENSE` into `forenod/plugins` too. The rest of this repository is not open source yet; the file `LICENSE` says so. The published program has parts of `packages/taxonomy`, `packages/model` and `packages/record` built into it, and those parts are under MIT in that form.

## MCP registry

The entry is `infra/mcp-registry/server.json`. Raise its version with every change of the tools. The steps are in [LAUNCH.md](LAUNCH.md).

## After a release

- `npm i -g forenod && forenod doctor` on a clean account.
- Raise the version in `packages/cli/package.json` and `plugins/forenod/.claude-plugin/plugin.json` together.
- A new Claude Code or Codex can change its hooks without notice. Run the checks in [HOOK-FINDINGS.md](HOOK-FINDINGS.md) against each new version; the table there says what we rely on.
