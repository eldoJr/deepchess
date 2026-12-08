---
inclusion: fileMatch
fileMatchPattern: "frontend/**/*.{ts,tsx,css}"
---

# DeepChess frontend design system

Editorial, spatial, minimal. Hairlines and whitespace, not boxes and cards. Every
state (hover, focus, loading, empty, error) is designed. No "coming soon"
placeholders and no `// TODO`.

## Stack

Next.js 16 App Router, React 18, TypeScript strict, Tailwind 3, framer-motion 13,
chess.js 1, zustand. Stockfish 17.1 (NNUE, WebAssembly) runs in the browser from `/engine/` (see `lib/engine/engine.ts`).
The backend API is expected to change: keep API calls thin, tolerate failure,
and fall back to local data (`useLibraryStore`, browser engine) so pages keep working.

## Tokens (never hard-code hex for UI chrome)

Colours are CSS variables (R G B triplets) switched by `[data-theme]` on `<html>`,
mapped in `tailwind.config.js`. Use only these classes:

- Surfaces: `bg-ink` (page), `bg-surface`, `bg-surface-raised`, `bg-surface-hover`, `bg-ink-raised`
- Lines: `border-ink-line` (default hairline), `border-ink-line-strong` (hover, emphasis)
- Text: `text-bone` (primary), `text-bone-dim` (body), `text-bone-faint` (meta, labels)
- Accent: `primary` / `primary-hover`; text on a primary fill is `text-primary-ink`
- Status: `text-good`, `text-warn`, `text-bad`, `text-info` (also `bg-*/NN`, `border-*/NN`)
- Inline styles: `rgb(var(--primary))`, `rgb(var(--ink-line-strong) / 0.5)`, board squares `var(--sq-light)` / `var(--sq-dark)`

Bot colours in `lib/bots.ts` are hex on purpose (they take alpha suffixes).

## Typography

- Display: `.display` (Inter Tight, -0.04em, line-height .95). Page titles 44–84px, section titles 30px, list titles 20–26px.
- Accent word: `.display-serif` (Instrument Serif italic), usually `text-primary` in titles or `text-bone-dim` in quiet lines/empty states.
- Labels: `.eyebrow` (mono 10.5px uppercase, tracked). Use it for every small label.
- Body 14–15px `text-bone-dim`; meta 12–13px `text-bone-faint`.
- All numbers: `.tnum` + `font-mono` for clocks, ratings, counts, evals.
- Sizes are generous: nothing interactive below 12px, body never below 13px.

## Layout

- Wrap pages in `<Page width="narrow|default|wide">` and start with `<PageHeader eyebrow title accent description aside />`.
- Use `<Section title accent action>` for blocks. Separate with whitespace and 1px `border-ink-line` rules.
- Lists of destinations: `<IndexList>` + `<IndexRow n title note meta href>` (numbered editorial rows). Avoid 3-column card grids.
- Numbers: `<StatStrip>` of `<Stat label value />`.
- Board pages: board left (or centred) at 520–720px via `<ResponsiveBoard>`, a slim right column (300–360px) of hairline-separated panels.
- Square corners everywhere (radius tokens are 0); `rounded-full` only for dots and switches.

## Primitives (`@/components/ui`)

`Page, PageHeader, Section, Reveal, Button, ButtonLink, IndexList, IndexRow, Stat,
StatStrip, CountUp, Skeleton, EmptyState, Segmented, Field, Input, Textarea, Range,
Toggle, Meter, Tag, Kbd`. Prefer these over new markup. Buttons: `variant` =
primary | secondary | ghost | danger, `size` = sm | md | lg, `loading`, `icon`, `trailing`.

## Motion

- Curve: `EASE_EXPO = [0.16, 1, 0.3, 1]` from `@/lib/motion`; Tailwind `ease-expo duration-400|600`.
- Springs: `SPRING_UI` (panels, indicators), `SPRING_PIECE`, `SPRING_SNAP`.
- Entrances: `<Reveal index={n}>` staggers 70ms. Lists stagger 40–50ms.
- Shared indicators via `layoutId` (active row, selected pill).
- Animate only `transform` and `opacity` (and colour transitions). Never animate width/height/top/left except `height: auto` collapses.
- Respect reduced motion (`useReducedMotion`), the global CSS already clamps durations.

## Chess building blocks

- `<Board>` / `<ResponsiveBoard>` (`@/components/board/*`): props `fen, orientation, movable ('white'|'black'|'both'|'none'), lastMove, isInteractive, onMove(uci), arrows, marks, feedback, errorKey (red frame flash on wrong input; the board never shakes), promotionPicker`.
- `<EvalBar score orientation height>`; `<GameMoveList moves currentIndex onClickMove annotations>` (`@/components/play/GameMoveList`).
- `@/lib/chess`: `START_FEN, applyUci, parseUci, uciToSan, pvToSan, formatLine, parsePgn, pliesFromSan, buildPgn, kingSquare, turnOf, Score, formatScore, winChance, classifyMove, MOVE_CLASS_META, accuracyFromLoss`.
- Engine: `useEngine()` → `Engine | null`; `engine.search(fen, { depth, movetime, multipv, skill, onUpdate })` resolves `{ bestMove, lines, score }` (scores are White POV). `engine.stop()` aborts (queued searches reject with `EngineAbortError`; catch it).
- Local data: `useLibraryStore` (games), `useTheme()` (mode, board palette, sound, legal-move dots, coordinates).

## Quality bar

- Strict types, no `any`, no unused code, no `TODO`.
- Every async view has skeleton, empty and error states with a way forward.
- Keyboard: focus-visible outlines (global), arrow-key navigation on move lists, Esc closes overlays.
- Accessible names on icon buttons, `role="status"`/`aria-live` for game state changes.
