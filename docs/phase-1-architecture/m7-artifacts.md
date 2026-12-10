# M7 local preview artifacts

**Date:** 2026-12-10. Artifacts are local and ignored by Git. Nothing was published or installed into the main IDE profile.

## VSIX

- File: `packages/ide-extension/dist/omnidesk-local-agent-0.1.0.vsix`
- Size: 21,939 bytes.
- SHA-256: `f7a301a1544491535e79f34ad3a9f0269f39b4db0c846235233bff159ea8b62a`.
- ZIP entries inspected: package/content-type manifests, extension `package.json`, README, bundled `dist/extension.cjs`, `media/panel.js`, `media/panel.css` and their directories only. No workspace/private state/config/environment files are included as archive entries.
- `npm run package:ide` builds/packages locally; it does not publish. Installation into a user's regular profile remains an explicit operator action using **Install from VSIX**.

## Observed build/host target

macOS 15.8.3 / arm64; standalone Node 26.5.1; installed Next 16.5.1. The temporary-profile editor smoke observed Cursor package 3.33.23, VS Code API 1.147.0, embedded Node 24.22.1. It verified VSIX installation, activation/commands/panel, SecretStorage, native shared-task replay/control and dirty-buffer/inspection boundaries. The disposable profile was removed.

This proves neither VS Code product compatibility nor manual password/approval/diff UX. Linux/Windows Runtime and other editors remain untested/unsupported as stated in the release matrix. A production build is not a signed installer or release publication.

## Dependency/distribution inventory

Root direct runtime dependency metadata was read from the installed packages, without changing dependencies:

| Package | Installed version | Declared license | License file present |
| --- | --- | --- | --- |
| `@fontsource-variable/vazirmatn` | 5.3.1 | OFL-1.1 | `LICENSE` |
| `lucide-react` | 1.88.0 | ISC | `LICENSE` |
| `next` | 16.5.1 | MIT | `license.md` |
| `react` | 19.3.1 | MIT | `LICENSE` |
| `react-dom` | 19.3.0 | MIT | `LICENSE` |
| `react-markdown` | 10.1.0 | MIT | `license` |
| `rehype-highlight` | 7.0.2 | MIT | `license` |
| `remark-gfm` | 4.0.1 | MIT | `license` |

The extension package declares `private: true` and `UNLICENSED`; no project-wide public distribution license, Marketplace policy, signing/update channel or complete transitive notices/SBOM package has been prepared. This is metadata inventory for a local preview, not completed public-distribution clearance. Preserve third-party license/font notices when preparing any future distribution.
