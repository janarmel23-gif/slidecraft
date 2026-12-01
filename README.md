# SlideCraft

**A design editor that's as easy as Canva, with the power features of PowerPoint: presentations, social posts, videos, print, docs, whiteboards, sheets, code, websites, emails and photo layouts.**
It runs entirely in your browser: no account, no server, nothing to install.

> Status: **Editor, animations, slide show, templates, teaching mode and PowerPoint import/export are done.** See the [roadmap](#roadmap) for what's next.

## Features available now

**Everything in one place**
- **Sidebar** on every page except the editor: Home, All tools, Templates, Your designs, Statistical and your own projects. It collapses to icons, and becomes a bar at the bottom on phones.
- **All tools** (`#/tools`): one searchable page with every design type, the generator, PowerPoint upload, Statistical and your own projects.
- **Statistical** (`#/statistical`): the Statistical Report Workspace, built in. It turns Excel, CSV, JSON and PDF files into checked, interactive reports. Work stays open when you switch pages.
- **My projects**: add the web address of any website or system of yours. It is saved in your browser only, and opens in a new tab or inside the page.

**PowerPoint import and export**
- **Upload a .pptx**: use the button, or drag it onto the home page. The importer converts:
  - Text (with placeholder, layout and master inheritance, bullets, links)
  - Shapes, pictures (with crops), lines and connectors, groups
  - Tables (as editable tables, merged cells included) and charts (bar, column, line, area, pie, doughnut, as editable charts)
  - Backgrounds (solid, gradient, picture), layout and master decorations
  - Speaker notes, hidden slides, transitions and common animations

  SmartArt and embedded media become labelled placeholders, and you get a short report of anything that changed.
- **Download as .pptx**: native, editable text, shapes, lines, pictures, tables and charts, plus native gradient backgrounds, speaker notes, hidden slides, transitions and auto-advance. Files open in PowerPoint, Keynote and Google Slides. Animations stay in SlideCraft for now.
- Old `.ppt` files: save them as `.pptx` in PowerPoint first.

**More ways to share**
- **PDF**: one page per slide, optional speaker-notes pages, three quality levels.
- **PNG / JPG images**: the current slide, all slides (as a .zip), a range like `1-3, 5`, or **just the selected element(s)**, cropped to them (right-click → *Download as image*). PNG can have a transparent background.
- **Web page (.html)**: a single file that plays the presentation in any browser, with transitions, animations and classroom activities. Pictures are packed inside. Send it, or upload it to GitHub Pages, Google Sites or your LMS.

**Built-in AI (free, runs on your device, no account or API key)**
- **Write real content**: in *Generate a presentation*, tick *Write real content with AI* and the AI fills every slide with facts, quiz questions, key words and speaker notes for the topic and grade level, in the language you choose.
- **Magic Write** (AI tab): improve, shorten, lengthen, simplify for kids, fix grammar, make formal or fun, turn into bullet points, or translate the selected text.
- **Speaker notes** for the current slide: **Generate notes** in the notes pane, or open its ▾ arrow for a **custom prompt** ("summarize this and add an analogy from sports"). New notes go under any you already wrote.
- **Background Remover** (free, on your device): **BG Remover** on a selected picture, or remove backgrounds **in bulk** from *Uploads → Select*. Each result is a new transparent PNG and the originals are kept. Uses the open ORMBG model (Apache-2.0, ≈44–88 MB, downloaded once).
- Engines: the browser's own built-in AI where available (Chrome), or a small open model (Qwen2.5 Instruct, "Fast" ≈480 MB or "Better" ≈1.2 GB) that downloads once and then runs offline with WebGPU (or on the CPU).
- Optional: use your own Claude API key instead, for higher-quality writing.

**Classroom**
- Interactive activities that work in the slide show and in shared web pages: **spinner wheel** (random name picker), **scoreboard**, **timer**, and a **matching game**.
- **Random groups**: paste your class list and get a slide with the groups.
- **Stock photos**: free openly licensed images (Openverse, no key), or Pexels / Unsplash with your free key. Photo credits can be added automatically.

**Teaching mode (Preschool to Grade 12)** 🍎
- **6 grade levels**: Preschool (Pre-K), Early years (K), Primary (1–3), Upper primary (4–6), Lower secondary (7–9), Upper secondary (10–12). Choosing a level:
  - sizes the text for the age group
  - limits quizzes to 2 big choices for preschool and 3 for K–3
  - suggests age-appropriate styles
  - puts the class level on the slides
- **66 teaching templates in 132 designs**, filterable by **grade** and **subject**:
  - 📖 **English (21)**: Alphabet Fun, Rhyme Time, Phonics, Sight Words, Sentence Building, Parts of Speech, Punctuation, Spelling Bee, Verb Tenses, Reading Comprehension, Creative Writing, Poetry, Figurative Language, Speaking Practice (ESL), Book Report, Essay Writing, Literature Analysis, Debate, Story Time, Show and Tell, Vocabulary Builder
  - ➗ **Math (16)**: Colours & Shapes, Numbers 1 to 5, Counting, Addition & Subtraction, Times Tables, Shapes & Geometry, Measurement & Time, Data & Graphs, Fractions, Ratios & Percentages, Mental Math Challenge, Math Problem Solving, Algebra & Equations, Angles & Triangles, Probability, Functions & Graphs
  - 🔬 **Science (17)**: Animals & Their Sounds, My Body & Senses, Weather & Seasons, Life Cycles, Parts of a Plant, States of Matter, The Solar System, Scientific Method, Ecosystems & Food Chains, Rocks, Volcanoes & Earthquakes, Human Body Systems, Forces & Motion, Climate & Environment, Cells, Atoms & the Periodic Table, Science Experiment, Research Project
  - Plus Social Studies, Arts, PE & Health, ICT and classroom life: Circle Time, My Feelings, Classroom Routines, Welcome to Class, Exam Revision, Quiz Review Game and more.
- **Interactive slide types**:
  - Quizzes: a click reveals the right answer with a ✓ badge and confetti.
  - Vocabulary flip-cards: each meaning appears on its own click.
  - **Picture cards** (emoji + word, one per click) for little ones.
  - **Count-it** slides: objects pop in one by one, then the number appears with gold stars.
  - Also step-by-step procedures, KWL charts, and Think · Pair · Share with a timer.
- **Classroom styles**: Playful Pastel, Rainbow Kids, Crayon Fun, Pastel Classroom, Chalkboard, Notebook, Graph Paper (math), Storybook (English) and Campus.

**Create any kind of design**
- **Create a design** on the home page: pick a design type, then a format with its real size:
  - 🖥️ **Presentation**: 16:9, 4:3, mobile-first 9:16, A4 slides
  - 💬 **Social Media**: Instagram post (square and portrait), Story / Reel / TikTok, Facebook post and cover, X post, LinkedIn post and banner, YouTube thumbnail and channel banner, Pinterest pin
  - 🎬 **Video**: 16:9, 9:16 and square videos made of timed, animated scenes (they play like a video in the slide show; Autoplay loops them)
  - 🖨️ **Print**: A4 flyer, poster, business card, certificate, invitation, postcard, menu, résumé, tri-fold brochure
  - 📄 **Doc**: A4 and US Letter pages
  - 🧩 **Whiteboard**: an extra-large canvas for sticky notes, mind maps and flowcharts
  - 📊 **Sheet**: editable tables with charts
  - ⌨️ **Code**: code snippets with syntax colours, terminal cards, walkthrough slides
  - 🌐 **Website**: one long page you can share with *Download → Web page (.html)*
  - ✉️ **Email**: a 600 px email layout
  - 🖼️ **Photo Editor**: square, 3:2 and 4:5 photo layouts
- **138 original design templates** (69 designs × 2 styles) for those formats. They were designed for SlideCraft, not copied from anywhere. Examples:
  - **Social**: grand opening, flash sale, quote card, 4-slide tips carousel, event story, product story, hiring post, podcast episode, video thumbnail, channel banner, page cover, LinkedIn banner, guide pin, announcement, giveaway, customer review
  - **Video**: product promo, reel intro, 3·2·1 countdown, memories slideshow, tutorial
  - **Print**: event and sale flyers, concert poster, business card (front and back), two certificates, party invitation, postcard, restaurant menu, modern and classic résumés, tri-fold brochure
  - **Docs**: project proposal, meeting notes, business report, lesson plan, letterhead letter, newsletter
  - **Whiteboard**: brainstorm, mind map, kanban, retrospective, SWOT, flowchart
  - **Sheets**: monthly budget, weekly planner, grade book, inventory, project tracker
  - **Code**: code snippet, terminal command, code walkthrough, API reference
  - **Websites**: landing page, portfolio, event site, online store
  - **Emails**: newsletter, sale, welcome, event invitation
  - **Photo**: collage, Polaroid, before & after, photo with quote, moodboard
  - **Presentation**: mobile-first pitch, big-type keynote
- Photo spots are empty **frames**: drop a photo on one, or select it and click an upload. Every template works in any of the 20 styles, and everything stays editable.

**Templates and generator (Canva-style)**
- **298 templates in total**: the 138 design templates above plus **160 presentation templates** across Teaching, Business, Education, Marketing, Report, Personal and Events. You can search them, filter by design type, format, category, grade and subject, preview every page, and recolour them with any of 20 design styles.
- **Generate a presentation**: type a topic, then pick a grade level, one of 80 presentation types, a style, the number of slides (3–15) and the slide size. You get a complete, editable deck, optionally already animated. Text auto-fits its boxes at every size.
- Insert pages from any template into the design you're editing (Design tab → Templates). Design templates are rebuilt at your design's size.

**Animations and transitions (Canva-easy, PowerPoint-deep)**
- ✍️ **Writing animations**: Handwriting (letters appear with a moving pen), Typewriter with a blinking cursor, Word by word, Letter bounce, Highlighter, Underline, and **Draw**, which pen-strokes lines and shapes. Chalkboard decks are handwritten automatically.
- 71 element animations with hover previews:
  - 25 entrances (Rise, Pop, Typewriter, Bounce, Spiral, Swing, Glitch, Light speed, Jack-in-box…)
  - 22 emphasis effects (Pulse, Wiggle, Heartbeat, Rainbow, Float, Rubber band, Pendulum…)
  - 16 exits (incl. Hinge, Drop, Poof)
  - 8 motion paths (Arc, Wave, Zigzag, Loop, Circle…)
- ✨ **Wow effects for the classroom**: real particle bursts (Confetti, Sparkle, Hearts, Gold stars, Fireworks) that fly out of any element.
- **Animate page**: one click animates every element on the slide with a stagger.
- Per-animation options: direction, speed, delay, and start (On click / With previous / After previous).
- **Animation Pane**: drag to reorder steps, change their triggers, play or remove them. Order badges appear on the canvas.
- 16 slide transitions: Fade, Dissolve, Push, Wipe, Split, Circle, Diamond, Zoom, Cover, Uncover, Flip, Cube, Spin, Swirl, Drop and **Morph**. Morph glides matching objects between slides. Durations and directions are adjustable, and you can apply a transition to all slides or set auto-advance.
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
- The fill colour menu has a built-in **transparency slider**: only the fill turns see-through, while the border and text stay solid (exported to PowerPoint as fill transparency).
- Lines and arrows: solid, dashed or dotted, with arrowheads.
- Images: upload, drag and drop onto the slide, or paste with Ctrl+V. Uploads are kept in a reusable library.
- Opacity, layer order, lock, duplicate and delete, plus a right-click menu.
- Unlimited undo/redo.

**Translation (free, on this device)** 🌐
- **Bilingual slides**: *Review → Translate slides* adds the translation (e.g. Bahasa Indonesia) under every line of a slide or the whole presentation, shrinking text to fit. Or replace the text, or make a translated copy. Speaker notes can be translated too, and *Remove translations* takes them off again.
- **Live subtitles in the slide show**: press **C** (or the **CC** button) to show a translation of the slide text, or of your speaker notes, at the bottom of the screen. Pick the language in the CC menu.
- **The app in Bahasa Indonesia**: the 🌐 button switches SlideCraft's menus and buttons (your slides are never changed). More languages (Malay, Filipino, Javanese, Thai, Vietnamese, Chinese, Japanese, Korean, Hindi, Arabic, Spanish, French, German, Portuguese) are translated automatically where the browser has a built-in translator.
- Uses the browser's built-in translator (Google Chrome) when it has one, otherwise SlideCraft's built-in AI model (downloaded once). Text never leaves your computer. New languages can be added in `src/ai/translate.ts`; interface wording lives in `src/i18n/`.

**More PowerPoint tools**
- **Font and paragraph** (while typing): superscript (Ctrl+.) and subscript (Ctrl+,), text highlight colours, numbered lists, increase/decrease list level. The **Aa** menu has *Change case* (Sentence case, lowercase, UPPERCASE, Capitalize Each Word, tOGGLE cASE), line spacing, character spacing, 1–3 text columns, text outline and *Clear all formatting*.
- **Shape effects** for any object: shadow, glow (any colour), reflection and 3-D rotation.
- **Insert** menu: text box, **links** (Ctrl+K) to a web page, an email address or another slide (they work in the slide show), **video** and **audio** (upload or a web link; they play in the slide show, with *Play automatically* and *Loop*), **symbols** (maths, Greek, arrows, fractions, currency…), **date & time**, **WordArt** (8 styles) and slide numbers.
- **View** menu: Normal, Slide Sorter, Outline and Slide Master views, **gridlines** with *snap to grid*, centre **guides**, and the **Selection Pane** (select, rename, hide, lock and re-order every object on the slide).
- **Review** menu: spell check as you type, and an **accessibility checker** (missing alt text, missing or duplicate slide titles, hard-to-read text contrast) where you can add alt text straight away.

**Slides (PowerPoint-style)**
- 7 built-in layouts with "Click to add…" placeholders: Title, Title & Content, Section Header, Two Content, Comparison, Title Only and Blank.
- Change a slide's layout and keep its text.
- New slide with a layout picker (Ctrl+M). Duplicate, delete, hide slide.
- Drag thumbnails to reorder.
- Sections: add, rename (double-click) and remove.
- Slide backgrounds: solid colours and gradients, applied to one slide or all of them.
- Speaker notes.
- Normal, Slide Sorter and **Outline** view (edit the text of every slide in one list). Zoom from 10% to 400%, or fit to the window.
- **Slide Master**: add a logo, footer, page number or background once, on the master or a layout, and it appears on every slide that uses it.
- **Comments**: comment on a slide or a selected object, reply, and resolve.
- **130+ Google Fonts** in a searchable font menu (fonts load only when used).

**Canva-style objects and tools**
- **Tables**: insert from presets, type straight into cells, header row, banding and colours.
- **Charts**: column, bar, line, area, pie and doughnut, edited in a data sheet.
- **Sticky notes**, **QR codes**, and **icons & stickers** from free icon libraries (searched online through Iconify).
- **Page numbers**: "3" or "3 / 10" text that updates itself on every slide.
- **Draw**: pen, marker, highlighter and signature tools straight on the slide.
- **Image tools**: replace, crop, flip, rounded corners, and adjustments (brightness, contrast, saturation, warmth, blur, grayscale, sepia, hue).
- **Change to frame**: turn any shape or freehand drawing into a photo frame. Select the shape (or a drawing) together with a photo, then click *Change to frame* or right-click it. The part of the photo under the shape stays in place. A shape on its own becomes an empty frame: drop a photo on it, or click an upload while it's selected. *Remove frame* turns it back into a normal picture. In PowerPoint, frames export as pictures cut to their shape.
- **Find and replace** across every slide (Ctrl+F / Ctrl+H).
- **Position**: align to page or selection, distribute evenly, exact X/Y.
- **Copy style**: copy one element's look and paste it onto others.
- **Magic Resize**: switch between 16:9, 4:3, square, story, A4 or a custom size. Content keeps its layout, and full-bleed backgrounds and edge bars stretch to fit. Resize in place or make a resized copy.
- **Brand Kit**: your colours, heading and body fonts and logos. Click to use them, or apply the brand to a whole presentation.
- **Save to Brand Kit**: save a logo you designed (the selected elements or a whole page, as PNG or JPG, with an optional transparent background) straight into the Brand Kit's logos from *Download → Save to Brand Kit* or the right-click menu. You don't need to download and re-upload it.
- **Version history**: automatic snapshots every 10 minutes plus "Save this version now". Restoring is undoable.
- **Print** from the File menu (Ctrl+P).

**Presenting**
- Full screen, **Presenter view** (notes, next slide and timer in a second window), **Autoplay** (loops), and **Present and record** (saves a video of the tab with your voice).
- In the show: **T** opens a countdown timer.
- **Rehearse timings**: practise your talk; SlideCraft records the time on each slide and can save it as auto-advance.

**Saving**
- Autosaves to your browser (IndexedDB).
- Dashboard of all your designs: create, open, rename, duplicate and delete.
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
| Find / Find and replace | Ctrl+F / Ctrl+H |
| Print | Ctrl+P |
| Zoom in / out / fit | Ctrl+= / Ctrl+- / Ctrl+0 |
| Slide show from start / current slide | F5 / Shift+F5 |
| In the show: next / back / black / white / timer / exit | Space or → / ← / B / W / T / Esc |

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests (Vitest) |
| `npm run test:e2e` | Run end-to-end tests (Playwright) against the production build. Locally it uses your installed Google Chrome |
| `npm run lint` | Lint with ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build into `dist/` |

## The Statistical app

`apps/statistical` is a copy of the Statistical Report Workspace with its own packages. `npm run build` builds it into `dist/statistical/`; `npm run dev` builds it once if it is missing.

| Command | What it does |
|---|---|
| `npm run sync:statistical` | Copy the latest version from `D:/Statistical` (or another folder: `npm run sync:statistical -- "E:/Folder"`). The original is never changed |
| `npm run build:statistical` | Rebuild it |

The copy differs in two places, applied by `scripts/sync-statistical.mjs`: pages of the same website may show it, and its offline cache clean-up leaves SlideCraft's caches alone. It keeps its own license: see [apps/statistical/LICENSE](apps/statistical/LICENSE). SlideCraft's MIT license does not cover it.

## Publish on GitHub Pages (free hosting)

1. Create a repository on GitHub and push this project to the `main` branch.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` now runs `.github/workflows/deploy.yml` and publishes the app at
   `https://<your-user>.github.io/<repo-name>/`.

The build uses relative paths and hash routing, so it works under any repository name with no configuration.
`.github/workflows/ci.yml` runs lint, typecheck, tests and the build on every push and pull request.

## Google sign-in and Drive (optional)

**Continue with Google** lets anyone sign up or sign in with their Google account (it is optional). While signed in, every presentation or design you edit is **saved to your Google Drive automatically** (a SlideCraft project in a "SlideCraft" folder; the top bar shows "Saved to Drive", and you can turn it off in the account menu). **Save all my designs to Drive** in the account menu copies everything in the browser at once. **Download → Save to Google Drive** saves the open deck as a SlideCraft project, a PowerPoint file or a **Google Slides** presentation. Files go into a "SlideCraft" folder, and saving again updates the same file. **Open from Google Drive** reopens them. SlideCraft asks only for the `drive.file` permission, so it can see only the files it created. Nothing loads from Google until the user clicks **Sign in with Google**.

One-time setup by the person hosting the site:
1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**. On the OAuth consent screen, either add each Google account under **Test users** or **Publish** the app so anyone can sign up.
2. Configure the **OAuth consent screen** (External) and add the scope `.../auth/drive.file`.
3. Go to **Credentials → Create credentials → OAuth client ID → Web application**. Add your origins under **Authorized JavaScript origins**: `http://localhost:5173` and `https://<your-user>.github.io`.
4. Give the Client ID to the app:
   - Locally: copy `.env.example` to `.env.local` and set `VITE_GOOGLE_CLIENT_ID`.
   - On GitHub Pages: in the repo, go to **Settings → Secrets and variables → Actions → Variables** and add `GOOGLE_CLIENT_ID`.
   - Or paste the Client ID into the app's **Sign in with Google** dialog; it is stored in that browser.

## Privacy and API keys

- Your decks and images never leave your browser unless you download a project file (or choose to save to Google Drive).
- Icon and sticker search sends only your search words to the public Iconify API. Nothing else is sent.
- **Built-in AI** (including the Background Remover) runs on your device: your text and pictures never leave your computer. The model files are downloaded once from the Hugging Face CDN (and the WASM runtime from jsDelivr) and cached by the browser.
- **Fonts** load from Google Fonts when a presentation uses them.
- **Stock photo search** sends only your search words to Openverse, Pexels or Unsplash.
- Optional keys (Claude, Pexels, Unsplash) are **your own**, typed into the app, stored only in your browser (localStorage), and sent only to that service. They are **never committed to this repo or bundled into the build**. `.env*` files are gitignored. Don't save keys on a shared computer.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Repo, tooling, CI, GitHub Pages deploy | ✅ Done |
| 1 | Core editor: canvas, text, shapes, images, slides, layouts, sections, autosave, shortcuts | ✅ Done |
| 2 | Formatting depth: ✅ Google Fonts, ✅ Find & Replace, ✅ Copy style, ✅ align/distribute, ✅ line & character spacing, ✅ columns, ✅ change case, ✅ superscript/subscript/highlight, ✅ WordArt & shape effects, ✅ Selection Pane, ✅ gridlines/guides · next: rulers, paragraph spacing before/after | Mostly done |
| 3 | Design system: ✅ templates + generator, **Slide Master**, Brand Kit, Magic Resize · next: theme variants, Tidy Up | Mostly done |
| 4 | Media: ✅ stock photos, icons, stickers, image crop/filters, tables, charts, QR codes, drawing, classroom activities · ✅ hyperlinks, ✅ audio/video, ✅ symbols, ✅ date & time · next: SmartArt, equations | Mostly done |
| 5 | Motion: animations + Animation Pane, motion paths, transitions incl. **Morph** (Zoom links still to come) | ✅ Done |
| 6 | Present: ✅ Slide Show, Presenter View, Autoplay, Present and record, countdown timer, rehearse timings, Outline view · next: Notes Page / Reading views | Mostly done |
| 7 | Import/export: ✅ **PPTX import & export** (tables and charts included), PDF, PNG/JPG, standalone HTML player · next: MP4 video | Mostly done |
| 8 | AI: ✅ built-in on-device AI (lesson writer, Magic Write, translate, speaker notes with custom prompts, Background Remover with bulk removal), optional Claude · next: Design Ideas, Magic Eraser | Partly done |
| 9 | Review: ✅ comments, ✅ spell check, ✅ accessibility checker · next: compare presentations, optional live co-authoring | Partly done |

### Known limitations (by design)
- **CMYK export**: browsers can't produce true CMYK. Print PDFs will have bleed and crop marks instead.
- **Generative image fill**: Magic Expand and Background Generator will use in-browser inpainting, not a generative image model.
- **Built-in AI quality**: small on-device models write simple text and can get facts wrong. Always check content before teaching with it. The optional Claude mode writes better text.
- **PPTX round-trip**: classroom activities export as text boxes (they're interactive only in SlideCraft and shared web pages). SmartArt and embedded video import as placeholders. Icons and drawings are exported as pictures. Animations are not written to .pptx yet. Video and audio, text columns, text outlines and shape effects stay in SlideCraft (PowerPoint files get the rest of the slide). Flip, Cube, Spin, Swirl, Drop and Morph transitions are saved as Fade.

## Project structure

```
src/
  app/        Dashboard, hash router, App shell
  model/      Document types, factories, layouts, shapes, schema migrations
  store/      Zustand editor store + Immer-patch undo history
  render/     Shared slide/element renderer (editor, thumbnails, slide show, export)
  animation/  Effects catalog, transitions, timing schedule, player, Morph
  present/    Slide show, presenter view, rehearse timings, recording
  player/     Standalone HTML player (built into public/player)
  ai/         Built-in on-device AI (engine + worker) and optional Claude writer
  stock/      Stock photo search (Openverse, Pexels, Unsplash)
  fonts/      Google Fonts catalog and font picker
  templates/  Design styles, deck blueprints, generator, gallery UI
  editor/     Canvas (Moveable + Selecto + TipTap), panels, toolbar, slide strip
  storage/    IndexedDB (Dexie), autosave, uploaded assets
  io/         Project files, PowerPoint import/export, PDF/PNG/JPG and HTML export
e2e/          Playwright end-to-end tests
  keyboard/   Shortcuts
  ui/         Icons, context menu
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## Developer

Developed by: Jan Armel Java Ajeno

## License

[MIT](LICENSE)
