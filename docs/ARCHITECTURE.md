# Architecture

Next.js App Router, one deployment. `app/` holds routes and server actions only;
everything reusable lives in `components/` and `lib/`.

## Routes

| Route | Entry file | Server actions | Notes |
| --- | --- | --- | --- |
| `/` | `app/page.tsx` | — | inserts into `students` directly from the client |
| `/details` | `app/details/page.tsx` | — | RPC `update_student_details`, then reads the row back |
| `/students` | `app/students/page.tsx` | — | `lib/fast-grid` virtualised table; no auth today |
| `/testimonials` | `app/testimonials/page.tsx` | `app/testimonials/actions.ts` | renders `components/testimonials/board.tsx` |
| `/testimonials/manage` | `app/testimonials/manage/page.tsx` | same | moderation queue, admin only |
| `/worksheets` | `app/worksheets/page.tsx` | `app/worksheets/actions.ts` | RPCs `list_worksheets`, `overall_leaderboard`, `worksheet_leaderboard` |
| `/worksheets/add` | `app/worksheets/add/page.tsx` | same | renders `components/worksheets/entry-form.tsx` |
| `/login` | `app/login/page.tsx` | `app/login/actions.ts` | email + password |
| `/landing-page` | `app/landing-page/page.tsx` | — | marketing page, single file |
| labs | `app/(labs)/*/page.tsx` | — | 404 in production |

## Components

| Folder | Contents |
| --- | --- |
| `layout/` | `site-nav.tsx` — the pill nav used by the roster and leaderboard |
| `students/` | testimonial dialog opened from `/details` |
| `testimonials/` | board, dither heading, signature renderer |
| `leaderboard/` | podium cards (CSS + shaders), table, worksheet nav |
| `signature-pad/` | the drawing pad and its CSS module |
| `worksheets/` | marks-entry form |
| `motion/` | shared duration/easing/spring tokens |
| `skeletons/` | boneyard skeleton JSON + registry, imported by the root layout |

## lib

- `lib/supabase/{client,server,middleware}.ts` — browser client, server client
  (cookies), and an **unused** middleware helper (no root `middleware.ts`).
- `lib/fast-grid/` — the virtualised grid behind `/students`.
- `lib/genie.ts` — the macOS-style minimise animation on `/details`.

## Conventions

- Routes: `app/<segment>/page.tsx`; colocate a route's server actions beside it.
- Shared UI: `components/<domain>/kebab-case.tsx`, named exports, `@/` imports.
- Data access goes through `lib/supabase`; no client is constructed elsewhere.
- SQL: numbered migrations in `supabase/migrations/`; data imports in
  `supabase/seed/`.
- Styling: Tailwind v4 utilities plus the `--color-*` tokens in
  `app/globals.css`; feature CSS modules/mini stylesheets stay next to their
  component.
