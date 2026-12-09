# Release verification

This document is the launch checklist for Neonstead `0.2.0` and later pre-release builds. It separates automated evidence from manual verification so platform support is not overstated.

## Versioning

- The semantic version is stored in `package.json` and injected into the app as `APP_VERSION`.
- The pause menu shows the running version; the development runtime exposes it as `window.__neonstead.version`.
- Every player-facing release needs a `CHANGELOG.md` entry describing added, changed, fixed and performance work.
- Bump patch for fixes, minor for backward-compatible gameplay/content, and treat save-format or control-breaking changes as requiring explicit migration/release notes.

## Automated release gate

Run these commands on a clean checkout before tagging a release:

```sh
npm ci --ignore-scripts
npm test
npm run build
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
| Localization | Switch English/Czech and verify the title, pause and settings shell | Screenshots |
| Performance | Measure representative busy-scene FPS and WebGL flush count; compare against the current baseline in PR notes | Profiling output |
| Resize/fullscreen | Resize, enter and leave fullscreen, and confirm the full game remains visible | Recording or screenshots |
| Desktop package | Launch the packaged app to the title screen and continue a save | Screenshot |
| Web build | Serve `dist/` locally and verify the title screen plus gameplay start | Screenshot |

## Platform status for 0.2.0

Verified locally in this repository state:

- Web build and unit/build checks on the development machine.
- macOS arm64 Electron DMG/ZIP packaging and startup in a previous packaging pass.

Not yet verified for this release:

- Windows NSIS installer startup.
- Linux AppImage startup.
- A complete fresh-machine install using only the published instructions.

Do not advertise Windows or Linux support until the corresponding manual matrix rows pass on those platforms.

## Known release risks

- GitHub-hosted `check` and Windows packaging failures have reproduced remotely while their exact commands pass locally; Azure log retrieval previously returned `BlobNotFound`, so the remote root cause remains unconfirmed.
- `npm audit` reports development-chain vulnerabilities without a safe non-breaking upgrade path. Reassess before a public release and do not hide the result.
- Large Phaser chunks trigger a bundler size warning. This is acceptable for the current pre-release but should be revisited if startup time becomes a player-facing issue.

## Release tagging flow

1. Confirm the automated gate passes locally.
2. Confirm the manual matrix rows needed for the target platform pass.
3. Update `package.json`, `package-lock.json` and `CHANGELOG.md` in the same release commit or PR.
4. Open a release PR; do not merge until review and required checks are green.
5. Tag only the merged release commit, using `v<major>.<minor>.<patch>`.
6. Attach verified desktop artifacts and the relevant changelog section to the release notes.
