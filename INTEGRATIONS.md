# Pöü integrations

## Gmail (Phase 4)

1. Google Cloud Console: create OAuth client (Web application).
2. Enable **Gmail API** for the project.
3. Authorized redirect URI (local dev on port 3001):
   - `http://localhost:3001/api/integrations/google/callback`
4. Add to `web/.env.local`:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI`
5. In Mail or Settings → Integrations, choose **Connect Google** for the active workspace.

Tokens are stored in Supabase when `SUPABASE_SERVICE_ROLE_KEY` is set and migration `002_email_integration.sql` is applied. Otherwise the account is registered locally and sync stays disabled until Supabase is configured.

## Supabase

Apply migrations in order from `supabase/migrations/`. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` on Netlify (server-only for the service key).

## Netlify

- Build command: `npm run build`
- Publish directory: `.next` (use `@netlify/plugin-nextjs`)
- Set all env vars from `.env.example`