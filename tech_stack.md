# Tech stack

Install current stable versions, check they are compatible (especially `react` with `react-konva`), pin them in `package.json`, commit the lockfile and record versions below. Do not upgrade during a feature step.

| Area | Choice | Why |
|---|---|---|
| UI | React + TypeScript (strict) | Required |
| Build | Vite | Required |
| Styling | Tailwind CSS with design tokens | Consistency |
| Canvas | Konva + react-konva | Required |
| Stroke shape | perfect-freehand | Smooth, pressure-aware strokes |
| State | Zustand | Small, selective re-renders |
| Undo/redo | Immer patches | Memory-efficient history |
| Storage | IndexedDB via `idb` | Simple typed wrapper |
| Validation | Zod | Safe loading of saved and imported files |
| PDF import | pdfjs-dist (PDF.js) (Phase 4) | Required |
| PDF export | pdf-lib (Phase 5) | Client-side PDF creation |
| Maths | Math.js (Phase 6) | Required |
| Equation display | KaTeX (Phase 6) | Readable equations |
| Font | @fontsource/atkinson-hyperlegible | Locally bundled readable font + multilingual fallbacks |
| Icons | lucide-react | One consistent set |
| Accessible UI parts | Radix UI primitives | Keyboard and focus handled |
| Offline | vite-plugin-pwa (Phase 7) | Classrooms have weak internet |
| Tests | Vitest, Testing Library, Playwright | Unit, component, end-to-end |
| Quality | ESLint, Prettier | Consistency |

## Scripts that must exist
`dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:e2e`

## Notes
- Load the PDF.js worker through Vite (`?url` import), from the same package version. No CDN.
- Lazy-load PDF.js, pdf-lib, Math.js and KaTeX so the board opens fast.
- No backend and no tracking in version 1. Fonts and assets are bundled locally.

## Installed versions
Pinned exact versions in `package.json` (lockfile committed):

- **Runtime dependencies (Phase 0):**
  - `react`: `19.3.1`
  - `react-dom`: `19.3.1`
  - `konva`: `10.14.0`
  - `react-konva`: `19.3.2`
  - `perfect-freehand`: `1.2.3`
  - `zustand`: `5.1.1`
  - `immer`: `11.2.26`
  - `idb`: `8.0.4`
  - `zod`: `4.6.7`
  - `lucide-react`: `1.98.0`
  - `@radix-ui/react-dialog`: `1.3.8`
  - `@radix-ui/react-slot`: `1.5.6`
  - `@fontsource/atkinson-hyperlegible`: `6.0.1`
- **Dev dependencies (Phase 0):**
  - `vite`: `8.4.6`
  - `@vitejs/plugin-react`: `6.4.0`
  - `tailwindcss`: `4.3.5`
  - `@tailwindcss/vite`: `4.3.5`
  - `typescript`: `6.0.3` (kept `<6.1.0` to satisfy `typescript-eslint` peer range)
  - `@types/react`: `19.3.4`
  - `@types/react-dom`: `19.3.0`
  - `@types/node`: `26.6.12`
  - `vitest`: `5.1.2`
  - `jsdom`: `31.3.0`
  - `@testing-library/react`: `16.3.3`
  - `@testing-library/jest-dom`: `8.0.0`
  - `@testing-library/user-event`: `14.6.15`
  - `@playwright/test`: `1.66.1`
  - `eslint`: `10.17.0`
  - `@eslint/js`: `10.0.1`
  - `typescript-eslint`: `8.79.0`
  - `eslint-plugin-react-hooks`: `7.1.1`
  - `eslint-plugin-react-refresh`: `0.5.8`
  - `globals`: `17.15.1`
  - `eslint-config-prettier`: `10.3.0`
  - `prettier`: `3.10.3`
- **Deferred to later phases:** `pdfjs-dist` (P4), `pdf-lib` (P5), `mathjs` (P6), `katex` (P6), `vite-plugin-pwa` (P7).
