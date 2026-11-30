# Gitex

Visual Git Graph & PR/MR Flow Overlay extension for VS Code (compatible with Cursor, Windsurf, and Antigravity IDE).

## Development

```bash
pnpm run install:all
pnpm run build
pnpm run typecheck
```

Press **F5** in VS Code to launch the Extension Development Host, then run **Gitex: Open Visual Git Graph** from the Command Palette.

## Worktree Workflow

Main repository stays on `main`. Feature worktrees live under `../Gitex-worktrees/`:

- `../Gitex-worktrees/phase1-git-engine` (`feat/git-engine`)
- `../Gitex-worktrees/phase1-graph-ui` (`feat/graph-ui`)
