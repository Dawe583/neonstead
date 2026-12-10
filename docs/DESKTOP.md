# Desktop packaging verification

Neonstead desktop artifacts are CI validation artifacts, not public releases. A human must still run the release checklist before publishing anything.

## Local verification

```sh
npm ci --ignore-scripts
npm test
npm run audit:prod
npm run build
npx electron-builder --publish never
```

For the full local gate, run `npm run ci` or `npm run ci -- --desktop` when the host can package the desired target.

## Icons

Generated `build/icon.png`, `build/icon.ico` and `build/icon.icns` resources are explicitly wired into the Linux, Windows and macOS package configuration so packaged builds do not fall back to the default Electron icon.

## Artifact names

Electron Builder is configured to emit stable names:

- `Neonstead-<version>-linux-<arch>.AppImage`
- `Neonstead-<version>-windows-<arch>-setup.exe`
- `Neonstead-<version>-mac-<arch>.dmg` and `.zip`

The packaging workflow uploads every produced `.AppImage` or installer `.exe` as a private CI artifact. These names are for identification and do not imply that startup has been verified on that platform.

## Known limits

- macOS arm64 packaging is verified locally on the development machine.
- Linux packaging has been reproduced in a Docker container; AppImage startup still needs a real Linux runtime check.
- Windows installer packaging is not verified locally: cross-packaging on macOS stops at the NSIS toolchain with `mac/makensis: Unknown system error -86`, so a native Windows runner/package check is still required.
- GitHub Actions log retrieval has intermittently returned Azure `BlobNotFound`; do not treat missing logs as evidence that a step passed.
