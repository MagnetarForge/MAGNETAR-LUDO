# MAGNETAR LUDO — Browser Edition

This folder is the browser version of MAGNETAR LUDO (React + TypeScript + Vite). It is separate from the native Android project and can be hosted as a static website on GitHub Pages.

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the local address shown by Vite (normally `http://localhost:3000`).

## Check the project

```bash
npm run typecheck
npm test
npm run build
```

## Publish on GitHub Pages

This repository is configured for the GitHub repository:

`https://github.com/MagnetarForge/MAGNETAR-LUDO`

1. Upload the contents of this browser project to the **root** of that repository.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **GitHub Actions** as the source.
4. Push or commit to the `main` branch.
5. Open the repository's **Actions** tab and check the “Build and deploy MAGNETAR LUDO” workflow.
6. When deployment succeeds, the site should be available at:

   `https://magnetarforge.github.io/MAGNETAR-LUDO/`

The Vite base path is configured for `/MAGNETAR-LUDO/` during GitHub Actions builds. Local development uses `/`.

## What is included

- `src/` — React screens, board, dice, token visuals, game rules and browser sound effects
- `index.html` — browser entry point
- `vite.config.ts` — Vite build and GitHub Pages base path
- `.github/workflows/deploy.yml` — automatic GitHub Pages deployment

## Browser storage and offline play

Settings, player names and the saved match are stored in the browser's local storage on that device. This edition is a local pass-and-play game; it does not require a multiplayer server.

## Native Android app

The native Kotlin/Jetpack Compose Android project is intentionally not included in this browser-only ZIP. Keep it in a separate `android/` folder or a separate repository. GitHub Pages hosts the browser edition, not an APK.
