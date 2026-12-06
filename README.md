# Gitex — Visual 2D Git & PR Flow for VS Code

**Gitex** maps your Git repository onto a **Horizontal 2D Branch Swimlane** so you can understand branches, forks, merges, conflicts, worktrees, and PR flows at a glance — works on **VS Code**, **Antigravity IDE**, **Cursor**, and **Windsurf**.

**Gitex** คือ Extension แสดงภาพ **Git และ PR Flow แบบ 2 มิติแนวนอน** ที่ช่วยให้เข้าใจโครงสร้าง Branch, การแตกสาย (Fork), การ Merge, Conflict Radar, Worktree และสถานะ PR/MR ได้ทันทีในสายตาเดียว — ใช้งานได้ทั้ง **VS Code**, **Antigravity IDE**, **Cursor** และ **Windsurf**

---

## Features / ฟีเจอร์หลัก

### 🗺 2D Horizontal Swimlane & Minimap
- **Horizontal Branch Swimlanes:** Sticky left branch lanes with distinct colors, `HEAD` badge, smart lane naming, and **Ahead/Behind (`↑` / `↓`)** counts.
- **Zero-Server Conflict Radar:** Detects merge conflicts before you merge (`⚠ N conflicts`) using `git merge-tree` dry-run without touching your working tree.
- **Working Tree Card (`✎`):** Shows uncommitted changes right after `HEAD` on your active branch.
- **Interactive Timeline Minimap Scrubber:** Click or drag along the bottom minimap to jump to any point in your repository's history.
- **Built for Large Repos:** Click any branch to focus, toggle **`Named Only`** or **`Compact`** rows in `⚙ View`, drag-to-pan canvas, and **Free Zoom (`30%` – `200%`)**.

### 🔀 Multi-Platform PR / MR Flow Overlay
- Supports **GitHub**, **GitLab** (cloud & self-hosted), and **Bitbucket**.
- Animated **Open / Draft / Merged PR** flow arrows with live **Review (`✓` / `✕`)** and **CI (`CI✓` / `CI✕` / `CI●`)** status.
- Secure authentication via VS Code's built-in GitHub auth and `SecretStorage` for GitLab / Bitbucket tokens.

### ⚡ Editor & Interactive Git Actions
- **Inline Git Blame Pill:** High-contrast sky/amber pill badge on the active editor line with Hover Card & 1-click jump to Gitex.
- **File Header CodeLens:** Commit count & last editor summary at the top of every tracked file.
- **Path Tracer & Shift+Click Compare:** Trace full commit ancestry or `Shift + Click` any 2 commits to compare changed files and open real VS Code side-by-side **Diff Editors**.
- **Right-Click Commit Menu & Quick Branch Actions:** `Create Branch`, `Cherry-Pick`, `Revert`, `Copy SHA`, `Pull`, `Checkout`, and `Merge` directly from the graph.
- **Worktree Badges & Auto-Refresh:** Detects `git worktree` folders and refreshes live on commit, checkout, or merge.

### 🐾 Git Pet Companion (Level & XP)
- 5-frame pixel-art companions (**🐱 Cat / 🐶 Dog / 🦊 Fox**) that walk, sit, nap, and jump along the Timeline Minimap dock, reacting to commits, merges, and pets.
- Earns **XP & Levels** (`Lv.1 Seed` → `Git Legend 👑`) based on your repository's commits and merges.
- Customize everything live from the **Gitex Settings Sidebar**.

---

## Quick Start / วิธีเปิดใช้งาน

- **Status Bar (มุมขวาล่าง):** คลิกปุ่ม **`⎇ Gitex`** หรือป้ายชื่อ Branch
- **Activity Bar (แถบซ้าย):** คลิกไอคอน **Gitex** เพื่อเปิดกราฟหรือปรับตั้งค่า
- **Source Control Panel:** คลิกไอคอน Gitex ตรงหัวแผง Source Control
- **Keyboard Shortcut / คีย์ลัด:** `Cmd + Alt + G` (macOS) / `Ctrl + Alt + G` (Windows/Linux)
- **Command Palette:** `Gitex: Open Visual Git Graph`

---

## License

Copyright (c) 2026 Peerawit-Y. All Rights Reserved. See [LICENSE](./LICENSE) for details.
