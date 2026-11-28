# Supabase

## Environment

| Variable | Used by |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser client, server client, middleware |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same |

## Clients (`lib/supabase/`)

- `client.ts` — browser client, safe to import from client components.
- `server.ts` — server client built from `cookies()`; use in server components
  and server actions.
- `middleware.ts` — session-refresh helper. **Not wired**: there is no root
  `middleware.ts`. Either add one that calls `updateSession`, or delete this
  file. Until then each admin page/action checks the user itself.

## RPCs used by the app

| RPC | Called from |
| --- | --- |
| `update_student_details(p_index, p_name, p_phone, p_school)` | `/details` |
| `list_worksheets()` | `/worksheets` |
| `overall_leaderboard()` | `/worksheets` |
| `worksheet_leaderboard(ws_number)` | `/worksheets` |

## Applying SQL

```bash
# migrations, in filename order
supabase db push

# one-off data imports (run once, not migrations)
psql "$DATABASE_URL" -f supabase/seed/insert_online_students.sql
psql "$DATABASE_URL" -f supabase/seed/insert_farade_students.sql
```

Migrations are additive and timestamp-ordered. The batch index format is
2-digit batch + institute code + 4-digit serial (`27ON0001`); institute codes
are `MX`, `SG`, `SK`, `FR`, `ON`.
