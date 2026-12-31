# SKETORA

**Online whiteboard and digital smartboard for teachers — calm, fast, and offline-ready.**

SKETORA is a browser-based teaching board built for schools, colleges, and live classroom sessions. It works without accounts, logins, or a backend server, and keeps every board saved privately on the user's own device.

---

## Who it is for

- **Teachers and educators** working live on laptops, projectors, interactive classroom panels, tablets, or phones — designed with plain-English labels, large controls, and zero clutter.
- **Maths teachers** who need clean geometry shapes, draggable angles, grids, graphs, a safe calculator, and typeset equations without switching apps.
- **Anyone annotating PDFs** such as worksheets, notes, or question papers directly in the browser without uploading files anywhere.

---

## Main features

### Home launcher (`/`) and multi-board management
- **Create new board** and **Continue last board** buttons.
- **My boards** list with open, rename, duplicate, and delete (with confirmation).
- **Import PDF** and **Open a backup** directly from the home page.
- **Install SKETORA** button using the browser install prompt where supported, or simple *Add to Home Screen* instructions on iPhone/iPad and other browsers; hides automatically once installed.
- Pre-rendered home page and 3 focused guide pages: `/teachers/`, `/maths/`, and `/annotate-pdf/`. The home page stays light and does not load board, PDF, or maths bundles.

### Writing and drawing tools
- **Pen, pencil, marker, and highlighter** with custom colours and opacity controls.
- **Pen mode and palm rejection** with a *Draw with finger* toggle for stylus and touch screens.
- **Fading laser pointer** for live explanations (never saved into the document).
- **Eraser** with both **partial eraser** (splits strokes where erased) and **whole-stroke eraser** modes, plus adjustable size.
- **Text tool** supporting **Hindi (Devanagari)** and other scripts with an inline editor safe for IME and on-screen keyboards.
- **Smooth, pressure-aware strokes** rendered via `perfect-freehand` and quadratic Bezier outlines on a 4-layer Konva canvas for sharp live-vs-committed parity at high DPI and zoom.

### Contrast-safe boards and grids
- Page backgrounds: **white**, **black**, and **green** chalkboard.
- Automatic ink visibility: switching backgrounds picks a readable default ink, hides matching swatches, and keeps existing strokes, shapes, and text readable (including in thumbnails and exports).
- Grid patterns: plain, **square**, **dot**, **isometric**, and **graph paper**.

### Shapes and geometry
- **29 shapes** grouped in 4 tabs (**Lines**, **2D**, **3D**, **Maths**) with large previews and names: lines, dashed lines, arrows, double arrows, curves, squares, rectangles, rounded rectangles, circles, ellipses, triangles, right triangles, parallelograms, trapeziums, rhombuses, pentagons, hexagons, octagons, stars, cubes, cuboids, cylinders, cones, spheres, pyramids, angles, number lines, coordinate axes, and first-quadrant axes.
- **Custom freeform polygon** drawing tool.
- **Optional fill colour and opacity** (*No fill* default) on closed 2D and 3D shapes, with ink staying visible above filled shapes.
- **Draggable 0°–360° Angle** with an upright live degree label and reflex arc support.

### Images
- Add images via **file picker**, **clipboard paste** (`Ctrl/Cmd+V` or the visible *Paste image* button for touch), or **drag and drop**.
- Supports **PNG, JPG, WebP, GIF (still frame), and SVG** (converted to a bitmap), with plain-English error messages for unsupported files.
- Automatic resizing for very large images and respect for EXIF photo orientation.
- **Non-destructive image crop** with 8 edge/corner handles, *Reset crop*, Cancel/Done, and full Undo/Redo support.
- Stored in IndexedDB and included in backup files. The eraser ignores images so they cannot be erased by accident.

### Selection, organization, and page management
- **Select tool** with tap, box, and lasso multi-select; move, corner resize, and top rotate handles.
- Floating menu and shortcuts for **Copy, Paste, Duplicate, Delete** (`Ctrl/Cmd+C`, `V`, `D`, `Delete`), working on the same page and across pages, coordinated with external image paste.
- **Group / Ungroup** (`Ctrl/Cmd+G` / `Ctrl/Cmd+Shift+G`), explicit **layer ordering** (front, back, forward, backward), and **lock / unlock** enforcement.
- **Per-page Undo / Redo** (Immer patches, up to 100 steps per page).
- **Floating control bar** at the bottom (dock left, centre, or right, or hide with a visible handle; phones show 5 main items plus *More*) and **bottom-left pager capsule** (*Previous*, *2/5*, *Next*).
- **Pages drawer**: add page, insert page between, duplicate, drag or *Move up/down* reorder, and delete with an **Undo** toast (the last page cannot be deleted, only cleared).
- **Full-screen presentation mode** keeping teaching controls visible plus an obvious *Exit*, with `PageUp`/`PageDown`/Arrow keys for presenter clickers.

### PDF import and PNG / PDF export
- **Import PDF** locally via `pdfjs-dist` (lazy-loaded with a local worker — no CDN). Each page is placed as a locked background image with progress and cancel support.
- **Export current page as PNG** or **selected / all pages as PDF** via lazy-loaded `pdf-lib` (automatic JPEG compression for documents over 15 pages), with progress and cancel support.
- Offscreen Canvas 2D renderer preserves **Hindi (Devanagari)** letter shaping, grids, fills, crops, highlighter opacity, and angle labels in both PNG and PDF exports.

### Maths tools (lazy-loaded)
- **Scientific calculator** powered by a restricted `mathjs` evaluator (no `eval` or `new Function`), with DEG/RAD mode, keypad, history, and *Add to page*.
- **Multi-function graph plotter** supporting up to 5 curves, custom ranges, legend, and PNG insertion onto the board.
- **Equation editor** powered by locally bundled `katex` with quick templates.

### Help, accessibility, and offline support
- Plain-English **Help dialog** with quick tips and keyboard shortcuts, plus a dismissible first-visit **welcome tip**.
- **Normal / Large button size** option for easier touch access.
- **Offline PWA** via `vite-plugin-pwa` in `prompt` mode — updates never auto-reload mid-lesson.
- **Autosave and backups**: dirty-only IndexedDB saves, visible save status indicator, **Save a copy** / **Open a backup** (validated as a new copy so existing work is never overwritten), and **two-tab read-only lock** using Web Locks + `BroadcastChannel`.

---

## Supported devices

- **Desktop and laptop:** Mouse, trackpad, and keyboard (tested at `1440×900`).
- **Interactive classroom panels:** Large-touch floating bar that docks left or right for easy reach from either side.
- **Tablets:** Touch and stylus layouts (tested at `820×1180`).
- **Phones:** Responsive layout with 5 primary bar items and *More* menu (tested at `390×844`).

---

## Privacy

SKETORA requires **no sign-up**, has **no backend server**, uses **no analytics or tracking**, and loads **no CDN fonts or scripts**. Boards, images, and imported PDFs stay saved privately in the browser's IndexedDB storage on your device. Use **Save a copy** to export a backup file when moving a lesson to another computer.

---

## Tech stack

See [tech_stack.md](./tech_stack.md) for the full list of libraries, scripts, and pinned versions.

---

## Running locally

Requires Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal (the home page is `/` and the board is `/board/`).

### Available commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Typecheck and build production assets to `dist/` |
| `npm run preview` | Serve the production `dist/` build locally |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc -b --noEmit`) |
| `npm run lint` | Run ESLint across the project |
| `npm run format:check` | Check Prettier formatting |
| `npm run test` | Run Vitest unit and component tests |
| `npm run test:e2e` | Run Playwright end-to-end tests across desktop, tablet, and phone |

---

## Deploying

SKETORA builds as a static multi-page site into `dist/` (`/`, `/board/`, `/teachers/`, `/maths/`, `/annotate-pdf/`, `sitemap.xml`, `robots.txt`, and `sw.js`). It works directly on free static hosts such as **Cloudflare Pages** or **GitHub Pages** with no server-side rewrite rules needed.

Before deploying to your own domain, update the placeholder URL (`https://sketora.pages.dev`) in:
- `src/shared/config/site.ts` (`SITE_URL`)
- `index.html`, `teachers/index.html`, `maths/index.html`, and `annotate-pdf/index.html` (canonical, Open Graph, Twitter, and JSON-LD URLs)
- `public/sitemap.xml` and `public/robots.txt`

---

## Known limitations

- **Local-only storage:** There is no cloud sync or user account system. Clearing browser data deletes local boards unless exported with **Save a copy**.
- **Animated GIFs:** Imported GIFs are kept as a single still frame.
- **Placeholder site URL:** Canonical, OG, sitemap, and robots URLs currently use `https://sketora.pages.dev` until replaced with the final live domain.
- **Hardware testing needed:** Physical stylus pressure and palm rejection, real phone/tablet safe areas, projector clickers, iOS Safari *Add to Home Screen* offline launch, and Hindi rendering across all target operating systems cannot be fully verified in automated headless browsers.
- **Build notice:** Vite logs a harmless future-compatibility notice regarding `__dirname` in `vite.config.ts`.
- **Internal storage key names:** For backwards compatibility with existing saved boards, the IndexedDB database name remains `universal-smartboard`.

---

## About

**A product of Wavesites**

- Instagram: [https://www.instagram.com/wavesites.pvt/](https://www.instagram.com/wavesites.pvt/)
- LinkedIn: [https://www.linkedin.com/company/wavesite/](https://www.linkedin.com/company/wavesite/)
