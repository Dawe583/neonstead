# Release verification

This document is the launch checklist for Neonstead `0.4.0` and later pre-release builds. It separates automated evidence from manual verification so platform support is not overstated.

## Versioning

- The semantic version is stored in `package.json` and injected into the app as `APP_VERSION`.
- The pause menu shows the running version; the development runtime, or a production page opened with `?perf=1`, exposes it as `window.__neonstead.version`.
- Every player-facing release needs a `CHANGELOG.md` entry describing added, changed, fixed and performance work.
- Bump patch for fixes, minor for backward-compatible gameplay/content, and treat save-format or control-breaking changes as requiring explicit migration/release notes.

## Automated release gate

Run these commands on a clean checkout before tagging a release:

```sh
npm ci --ignore-scripts
npm test
npm run audit:prod
npm run build
npm run perf:smoke
npm run ci
```

For desktop packaging on the host platform:

```sh
npm run desktop:package -- --publish never
```

The local CI wrapper is `npm run ci`; use `npm run ci:desktop` when packaging is part of the verification pass.

## Manual playtest matrix

| Area | Required check | Evidence |
| --- | --- | --- |
| New game | Start expedition, read the opening guidance, recruit Kael and reach the first construction objective | Recording or screenshots |
| Continue | Reload the app, continue an autosave and confirm story/inventory/positions survive | Recording or screenshots |
| Migration | Load a save from the previous released version and confirm migrated fields plus progress | Before/after state notes |
| Main story | Complete at least one chapter transition and confirm the chapter card, objective and unlock text | Recording |
| Epilogue | Verify settler requests, Ark restoration projects, caches and upgrade guidance remain available | Screenshots/state notes |
| Interiors | Enter and exit every unlocked interior without trapping the player; use one station per interior | Recording |
| Controls | Rebind one key, restart or reload, confirm persistence and reset-to-defaults | Screenshot/state note |
| Accessibility | Check HUD scale presets, reduced motion and objective contrast at a small and large window | Screenshots |
| English copy | Verify the title, pause, settings, chapter card and feedback render in English, with no settings language switch | Screenshots |
| Performance | Run `npm run perf:smoke`; investigate any regression in frames, WebGL flushes/frame or visible-object count before release | Smoke output |
| Resize/fullscreen | Resize, enter and leave fullscreen, and confirm the full game remains visible | Recording or screenshots |
| Desktop package | Launch the packaged app to the title screen and continue a save | Screenshot |
| Web build | Serve `dist/` locally and verify the title screen plus gameplay start | Screenshot |

## Renderer performance smoke budget

`npm run perf:smoke` builds on the production `dist/` output, launches local Chrome/Chromium headlessly, starts a fresh expedition and measures stable renderer proxy metrics for about 1.5 seconds. It is a regression guard, not an FPS promise: machine speed and GPU availability still require manual playtesting.

Current budgets:

| Metric | Budget | Meaning |
| --- | ---: | --- |
| Frames | at least 75 | The renderer reached the floor for the fixed headless playback sample. |
| WebGL flushes/frame | at most 10 | Catches severe batching regressions such as unbatched lighting or vector overlays. |
| Visible world objects | at most 280 | Catches broken exact culling or runaway object creation. |
| Visible HUD objects | at most 30 | Guards the compact HUD texture strategy. |

Failure output names the metric that regressed. If Chrome is not on the default path, set `NEONSTEAD_BROWSER` to the executable. The production runtime exposes debug objects only when opened with `?perf=1`.

## Artifact naming and publishing

Desktop artifacts use consistent `Neonstead-<version>-<platform>-<arch>` names, for example `Neonstead-0.2.0-mac-arm64.dmg`, `Neonstead-0.2.0-mac-arm64.zip`, `Neonstead-0.2.0-linux-x64.AppImage` and `Neonstead-0.2.0-windows-x64-setup.exe`. CI may upload workflow artifacts for verification, but nothing is published as a GitHub release or public installer automatically. Release publication, tagging and artifact attachment require explicit human action after the checklist passes.

## Platform status for 0.2.0

Verified locally in this repository state:

- Web build and unit/build checks on the development machine.
- macOS arm64 Electron DMG/ZIP packaging and startup in a previous packaging pass. Current artifact naming was verified locally as `Neonstead-0.2.0-mac-arm64.dmg` and `Neonstead-0.2.0-mac-arm64.zip`.
- Windows x64 NSIS installer packaging as `Neonstead-0.2.0-windows-x64-setup.exe` after installing Rosetta 2 on the macOS development machine. Installer startup still requires a native Windows runtime check.
- Linux arm64 AppImage packaging as `Neonstead-0.2.0-linux-arm64.AppImage` in a Docker Linux container. AppImage startup still requires a real Linux runtime check.

Not yet verified for this release:

- Windows NSIS installer startup.
- Linux AppImage startup.
- A complete fresh-machine install using only the published instructions.

Do not advertise Windows or Linux support until the corresponding manual matrix rows pass on those platforms.

## Known release risks

- GitHub-hosted `check` and Windows packaging failures have reproduced remotely while their exact commands pass locally; Azure log retrieval previously returned `BlobNotFound`, so the remote root cause remains unconfirmed. The `check` workflow now runs only on `main` pushes and pull requests to avoid duplicate branch/PR runs wasting hosted-runner quota.
- Vercel preview deployments are rate-limited by the current account; repeated commit-level pushes can exhaust the daily deployment allowance even when the web build is healthy. Batch pushes or use local `npm run build`/`npm run perf:smoke` for routine verification when that limit is active.
- `npm run audit:prod` currently passes with zero production vulnerabilities. Full `npm audit` reports 11 moderate development-chain vulnerabilities in the Electron packaging chain (`glob`, `minimatch`, `@electron/asar` and related packages) without a safe non-breaking upgrade path; the suggested downgrade to `electron-builder@24.13.3` is not accepted blindly because it can regress support for the current Electron runtime. This is an accepted dev-only pre-release risk, not a shipped-runtime dependency risk. Reassess before every public release and do not hide the result.
- Large Phaser chunks trigger a bundler size warning. This is acceptable for the current pre-release but should be revisited if startup time becomes a player-facing issue.

## Release tagging flow

1. Confirm the automated gate passes locally.
2. Confirm the manual matrix rows needed for the target platform pass.
3. Update `package.json`, `package-lock.json` and `CHANGELOG.md` in the same release commit or PR.
4. Open a release PR; do not merge until review and required checks are green.
5. Tag only the merged release commit, using `v<major>.<minor>.<patch>`.
6. Attach verified desktop artifacts and the relevant changelog section to the release notes.

## Packaging retry and rollback flow

- If packaging fails, do not tag or publish. Save the full command output, remove `release/`, retry once on a clean checkout, then investigate the first failing packaging step rather than re-running blindly.
- If a workflow artifact upload fails after a successful package build, retry only the workflow/job; the locally produced artifact remains the source of truth for manual verification.
- If a bad release is discovered before publication, delete the draft/tag before announcing it. If it was already published, keep the artifacts immutable, publish a corrective patch release and link the rollback guidance in both changelogs.
- Never attach or advertise artifacts that have not completed the manual startup row for their platform.
