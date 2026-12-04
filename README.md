# Gitex — Visual 2D Git & PR Flow for VS Code

**Gitex** is a visual Git & Pull Request flow extension for **VS Code**, **Antigravity IDE**, **Cursor**, and **Windsurf**.  
Instead of a cramped commit list, Gitex maps your repository onto a **Horizontal 2D Branch Swimlane** so you can understand branches, forks, merges, worktrees, and PR flows at a glance.

---

## Features

- **2D Horizontal Branch Swimlane Map**
  - Sticky left branch lanes with distinct colors, `HEAD` badge, and commit counts.
  - Chronological **Oldest → Newest** flow with color-matched curves and clear **`Branch`**, **`Merge`**, **`SQUASH`**, and **`Open PR`** labels.
- **Multi-Platform PR / MR Flow Overlay**
  - Supports **GitHub**, **GitLab** (cloud & self-hosted), and **Bitbucket**.
  - Displays live **Open / Draft / Merged PRs**, plus **Review (`✓` / `✕`)** and **CI (`CI✓` / `CI✕` / `CI●`)** status right on the flow arrows.
  - Secure authentication via VS Code's built-in GitHub auth and `SecretStorage` for GitLab / Bitbucket tokens.
- **Built for Large Repos**
  - **Click any Branch** on the left sidebar to focus that branch + `main`.
  - **`Named Only`** filter to hide unnamed historical lanes.
  - **`Compact`** mode to fit 2× more branches on screen.
  - **Free Zoom (`30%` – `200%`)** via slider, `−` / `+` buttons, Trackpad pinch, or `Cmd/Ctrl + Scroll`.
- **Interactive Inspection & Actions**
  - **Path Tracer:** Click any commit to highlight its full ancestor history and dim unrelated paths.
  - **Shift + Click Compare:** Compare any 2 commits to list every changed file between them.
  - **Click-to-Diff:** Click any file in the Inspector or Compare panel to open a real VS Code side-by-side Diff Editor.
  - **Quick Branch Actions:** `Pull`, `Checkout`, and `Merge` directly from branch headers.
  - **Worktree Badges:** Automatically detects and labels branches checked out in `git worktree` folders.
  - **Auto-Refresh:** Watches `.git/HEAD` and `.git/refs/**` to update live on commit, checkout, or merge.

---

## Quick Start

Open Gitex from anywhere in your IDE:
- **Status Bar (bottom-right):** Click **`⎇ Gitex`** or the active branch badge
- **Activity Bar (left sidebar):** Click the **Gitex** icon → **Open Visual Git Graph**
- **Source Control Panel:** Click the Gitex icon in the Source Control title bar
- **Keyboard Shortcut:** `Cmd + Alt + G` (macOS) / `Ctrl + Alt + G` (Windows/Linux)
- **Command Palette:** `Gitex: Open Visual Git Graph`

---

## Development

```bash
pnpm install
pnpm run typecheck
pnpm run test
pnpm run build
```

Press **F5** in VS Code to launch the Extension Development Host.

### Packaging & Publishing

```bash
npx @vscode/vsce package --no-dependencies
npx ovsx publish gitex-<version>.vsix -p <OPEN_VSX_TOKEN>
```

---

## License

See [LICENSE](./LICENSE) for details.
