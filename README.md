# SlideCraft

**A presentation editor that's as easy as Canva, with the power features of PowerPoint.**
It runs entirely in your browser: no account, no server, nothing to install.

> Status: **Core editor, animations, slide show and templates are done.** See the [roadmap](#roadmap) for what's next.

## Features available now

**Templates and generator (Canva-style)**
- **28 ready-made templates** across Business, Education, Marketing, Report, Personal and Events. You can search them, filter by category chip, preview every slide, and recolour them with any of 12 design styles before using one.
- **Generate a presentation**: type a topic, then pick a type (14 structures such as Pitch Deck, Group Project, Lesson Plan, Thesis Defense or Statistics Report), a design style, the number of slides (3–15) and the slide size. You get a complete, editable deck with stat cards, timelines, team, bar charts, quotes and agendas, optionally already animated.
- Insert slides from any template into the deck you're editing (Design tab → Templates).

**Animations and transitions (Canva-easy, PowerPoint-deep)**
- 40 element animations with hover previews:
  - 16 entrances (Rise, Pan, Pop, Wipe, Typewriter, Bounce, Neon…)
  - 12 emphasis effects (Pulse, Wiggle, Spin, Heartbeat, Glow…)
  - 10 exits
  - 8 motion paths (Arc, Wave, Zigzag, Loop, Circle…)
- **Animate page**: one click animates every element on the slide with a stagger.
- Per-animation options: direction, speed, delay, and start (On click / With previous / After previous).
- **Animation Pane**: drag to reorder steps, change their triggers, play or remove them. Order badges appear on the canvas.
- 13 slide transitions: Fade, Dissolve, Push, Wipe, Split, Circle, Zoom, Cover, Uncover, Flip, Cube and **Morph**. Morph glides matching objects between slides. Durations and directions are adjustable, and you can apply a transition to all slides or set auto-advance.
- **Slide Show**: F5 starts from the beginning, Shift+F5 from the current slide.
  - Fullscreen, with click/keys/wheel navigation.
  - B/W keys for a black or white screen; hidden slides are skipped.
  - Going back shows a slide in its finished state.

**Editing**
- Drag, resize and rotate anything, with smart snapping guides to slide edges, centers and other objects, plus gap spacing hints.
- Marquee multi-select, Shift-click to add, and group move/resize/rotate.
- Text boxes with rich editing: bold, italic, underline, strikethrough and bullets. Fonts, size, colour, horizontal and vertical alignment.
- Text boxes grow as you type.
- 16 shapes. You can double-click a shape to type in it. Fill, border colour and border width.
- Lines and arrows: solid, dashed or dotted, with arrowheads.
- Images: upload, drag and drop onto the slide, or paste with Ctrl+V. Uploads are kept in a reusable library.
- Opacity, layer order, lock, duplicate and delete, plus a right-click menu.
- Unlimited undo/redo.

**Slides (PowerPoint-style)**
- 7 built-in layouts with "Click to add…" placeholders: Title, Title & Content, Section Header, Two Content, Comparison, Title Only and Blank.
- Change a slide's layout and keep its text.
- New slide with a layout picker (Ctrl+M). Duplicate, delete, hide slide.
- Drag thumbnails to reorder.
- Sections: add, rename (double-click) and remove.
- Slide backgrounds: solid colours and gradients, applied to one slide or all of them.
- Speaker notes.
- Normal view and Slide Sorter view. Zoom from 10% to 400%, or fit to the window.

**Saving**
- Autosaves to your browser (IndexedDB).
- Dashboard of all your presentations: create, open, rename, duplicate and delete.
- **Save to file / Open project file**: a portable `.slidecraft.json` that includes your images.

### Keyboard shortcuts
| Action | Keys |
|---|---|
| Undo / Redo | Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) |
| Copy / Cut / Paste | Ctrl+C / Ctrl+X / Ctrl+V |
| Duplicate selection (or slide if nothing selected) | Ctrl+D |
| Duplicate slide | Ctrl+Shift+D |
| New slide | Ctrl+M |
| Select all | Ctrl+A |
| Delete | Delete / Backspace |
| Nudge (1px / 10px) | Arrows / Shift+Arrows |
| Bring forward / Send backward | Ctrl+] / Ctrl+[ (add Shift for front/back) |
| Edit selected text | Enter (Esc to finish) |
| Previous / next slide | PageUp / PageDown (or arrows with nothing selected) |
| Zoom in / out / fit | Ctrl+= / Ctrl+- / Ctrl+0 |
| Slide show from start / current slide | F5 / Shift+F5 |
| In the show: next / back / black / white / exit | Space or → / ← / B / W / Esc |

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests (Vitest) |
| `npm run lint` | Lint with ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build into `dist/` |

## Publish on GitHub Pages (free hosting)

1. Create a repository on GitHub and push this project to the `main` branch.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` now runs `.github/workflows/deploy.yml` and publishes the app at
   `https://<your-user>.github.io/<repo-name>/`.

The build uses relative paths and hash routing, so it works under any repository name with no configuration.
`.github/workflows/ci.yml` runs lint, typecheck, tests and the build on every push and pull request.

## Privacy and API keys

- Your decks and images never leave your browser unless you download a project file.
- Later phases add optional AI and stock-photo features. Those use **your own** API keys (Claude, Unsplash, Pexels), which you type into the app's Settings. The keys are stored only in your browser and are **never committed to this repo or bundled into the build**. `.env*` files are gitignored.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Repo, tooling, CI, GitHub Pages deploy | ✅ Done |
| 1 | Core editor: canvas, text, shapes, images, slides, layouts, sections, autosave, shortcuts | ✅ Done |
| 2 | Formatting depth: font controls, paragraph spacing, columns, WordArt effects, group/align/distribute, Selection Pane, Find & Replace, Format Painter, rulers/guides/gridlines | Next |
| 3 | Design system: themes & variants, picture/pattern backgrounds, **Slide Master**, Brand Kits, Magic Resize, Tidy Up (✅ templates + generator done early) | Partly done |
| 4 | Media: stock photos/videos, icons, image crop/filters, tables, charts, SmartArt, hyperlinks, audio/video, screen recording | Planned |
| 5 | Motion: animations + Animation Pane, motion paths, transitions incl. **Morph** (Zoom links still to come) | ✅ Done |
| 6 | Present: ✅ Slide Show (F5 / Shift+F5) · next: **Presenter View**, rehearse timings, recording, Outline / Notes Page / Reading views | Partly done |
| 7 | Import/export: **PPTX import & export**, PDF, PNG/JPG/SVG, MP4 video, standalone HTML player | Planned |
| 8 | AI: Magic Design, Magic Write, Translate, Design Ideas (Claude API); Background Remover, Magic Eraser/Grab/Expand (in-browser) | Planned |
| 9 | Review: comments, spell check, compare presentations; optional live co-authoring | Planned |

### Known limitations (by design)
- **CMYK export**: browsers can't produce true CMYK. Print PDFs will have bleed and crop marks instead.
- **Generative image fill**: Magic Expand and Background Generator will use in-browser inpainting, not a generative image model.
- **PPTX round-trip**: complex animations and SmartArt may need small touch-ups in PowerPoint, the same caveat Canva gives.

## Project structure

```
src/
  app/        Dashboard, hash router, App shell
  model/      Document types, factories, layouts, shapes, schema migrations
  store/      Zustand editor store + Immer-patch undo history
  render/     Shared slide/element renderer (editor, thumbnails, slide show, export)
  animation/  Effects catalog, transitions, timing schedule, player, Morph
  present/    Slide show
  templates/  Design styles, deck blueprints, generator, gallery UI
  editor/     Canvas (Moveable + Selecto + TipTap), panels, toolbar, slide strip
  storage/    IndexedDB (Dexie), autosave, uploaded assets
  io/         Project file import/export
  keyboard/   Shortcuts
  ui/         Icons, context menu
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## License

[MIT](LICENSE)
