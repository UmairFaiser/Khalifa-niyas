# Khalifa Niyas — student platform

Student registration, record updates, testimonials, worksheet marks and the
worksheet leaderboard for the A/L ICT classes.

## Run it

```bash
cd khalifa-niyas
pnpm install
pnpm dev          # http://localhost:3000
pnpm build        # production build (also runs the type checker)
pnpm lint
```

Copy `.env.example` to `.env.local` and fill in the two Supabase values.

## Routes

| URL | What it does | Auth |
| --- | --- | --- |
| `/` | Student registration → index number | public |
| `/details` | Look up a record, add school / fix name and phone | public |
| `/students` | Full student database with per-column filters | **public** |
| `/testimonials` | Published testimonials board | public |
| `/testimonials/manage` | Moderate submitted testimonials | admin |
| `/worksheets` | Overall / per-worksheet leaderboard | public |
| `/worksheets/add` | Enter marks for a student | admin |
| `/login` | Admin sign-in | — |
| `/landing-page` | Marketing page (unlinked from the app) | public |

Design labs live in `app/(labs)/` — `/bookmark`, `/scatter`, `/break`,
`/sign-in-dialog`. They render in `next dev` and return 404 in production.

## Structure

```
app/                     routes only (pages, layouts, server actions)
  (labs)/                design tools, guarded by (labs)/layout.tsx
components/              UI by domain: layout, students, testimonials,
                         leaderboard, signature-pad, worksheets, motion,
                         skeletons
lib/                     supabase clients, fast-grid, genie animation
docs/                    architecture, Supabase notes, data-model notes
supabase/migrations/     ordered SQL migrations
supabase/seed/           one-off data imports (not migrations)
public/images|fonts|badges
```

`@/*` maps to the project root, so `@/lib/supabase/client`,
`@/components/leaderboard/...` and `@/app/worksheets/actions` all resolve.

## Reading

- `docs/ARCHITECTURE.md` — route/feature map and the conventions in use.
- `docs/HOW_STUDENTS_TABLE_WORKS.md` — the students table and index format.
- `docs/SUPABASE.md` — clients, RPCs, migrations and how to apply them.

## Deploy

Vercel builds this folder (`khalifa-niyas/`), not the repository root.
`middleware.ts` is not wired yet, so session refresh / route protection is
per-page: `app/worksheets/add`, `app/testimonials/manage` and the server
actions check the user themselves.
