# Tech stack

Libraries, scripts, and installed versions for **SKETORA** (a product of Wavesites). Exact versions match `package.json` and `package-lock.json`.

| Area | Choice | Why |
|---|---|---|
| UI | React + TypeScript (`strict`) | Type-safe, component-based UI |
| Build | Vite | Fast dev server and multi-page static build |
| Styling | Tailwind CSS with design tokens | Consistent, calm classroom palette |
| Canvas | Konva + `react-konva` | Layered canvas rendering and fast pointer drawing |
| Stroke shape | `perfect-freehand` | Smooth, pressure-aware strokes |
| State | Zustand | Small store with selective re-renders |
| Undo / redo | Immer patches | Memory-efficient per-page history |
| Storage | IndexedDB via `idb` | Local-first typed persistence (zero backend) |
| Validation | Zod | Safe parsing of saved boards and imported backups |
| PDF import | `pdfjs-dist` (PDF.js) | Client-side PDF page rendering with local worker |
| PDF export | `pdf-lib` | Client-side multi-page PDF creation |
| PowerPoint export | `pptxgenjs` | Lazy-loaded client-side editable `.pptx` creation for Create slides |
| Background removal | `onnxruntime-web` (MIT) + `u2netp.onnx` (Apache-2.0) | Lazy-loaded on-device Smart background removal alongside instant Canvas 2D Simple mode |
| Maths | `mathjs` | Safe restricted expression evaluation (no `eval` / `new Function`) |
| Equation display | KaTeX | Locally bundled readable maths typesetting |
| Font | `@fontsource/atkinson-hyperlegible` | Locally bundled readable font with multilingual fallbacks |
| Icons | `lucide-react` | Single consistent icon set |
| Accessible UI parts | Radix UI primitives | Keyboard navigation and focus handling |
| Offline | `vite-plugin-pwa` | Prompt-mode offline service worker and web manifest |
| Tests | Vitest, Testing Library, Playwright | Unit, component, and cross-viewport E2E tests |
| Quality | ESLint, Prettier | Consistent code style and static checks |

## Scripts

`dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `format:check`, `test`, `test:watch`, `test:e2e`

## Architecture notes

- **No backend, no tracking, no CDN.** Fonts, icons, KaTeX assets, and the PDF.js worker (`?url` import) are all bundled locally.
- **Lazy loading.** `pdfjs-dist`, `pdf-lib`, `pptxgenjs`, `mathjs`, `katex`, and `onnxruntime-web` (`+ u2netp.onnx` model) are loaded only when used, and `.wasm`/`.onnx` files are excluded from Workbox precaching so initial installs stay small.
- **Multi-page static output.** Vite builds six HTML entry points (`/`, `/board/`, `/slides/`, `/teachers/`, `/maths/`, `/annotate-pdf/`) with `workbox.navigateFallback: null` so static hosts and the offline service worker serve each route directly.

## Installed versions

### Runtime dependencies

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
- `pdfjs-dist`: `6.5.438` (`^6.5.438` in `package.json`)
- `pdf-lib`: `1.17.1` (`^1.17.1` in `package.json`)
- `pptxgenjs`: `4.0.1` (`^4.0.1` in `package.json`)
- `onnxruntime-web`: `1.31.1` (`^1.31.1` in `package.json`)
- `mathjs`: `15.3.0` (`^15.3.0` in `package.json`)
- `katex`: `0.19.6` (`^0.19.6` in `package.json`)

### Dev dependencies

- `vite`: `8.4.6`
- `@vitejs/plugin-react`: `6.4.0`
- `vite-plugin-pwa`: `2.0.0` (`^2.0.0` in `package.json`)
- `tailwindcss`: `4.3.5`
- `@tailwindcss/vite`: `4.3.5`
- `typescript`: `6.0.3` (kept `<6.1.0` to satisfy `typescript-eslint` peer range)
- `@types/react`: `19.3.4`
- `@types/react-dom`: `19.3.0`
- `@types/node`: `26.6.12`
- `@types/katex`: `0.16.8` (`^0.16.8` in `package.json`)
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
