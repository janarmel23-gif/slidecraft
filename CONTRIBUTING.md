# Contributing to SlideCraft

## Setup

```bash
npm install
npm run dev        # http://localhost:5173
```

## Before you open a pull request

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI runs the same four checks on every push and pull request.

## Ground rules

- **Never commit API keys.** Keys (Claude, Unsplash, Pexels) are typed into the app's Settings
  and stay in the user's browser. `.env*` files are gitignored.
- Every edit to a deck goes through `useEditor.getState().update(...)` so it gets undo/redo.
- Elements render through `src/render/ElementView.tsx`. The editor, thumbnails, slide show and
  exporters all share it, so a new element type only needs one renderer.
- If you change the saved deck shape, bump `SCHEMA_VERSION` in `src/model/types.ts` and add a
  step in `src/model/migrations.ts`.
