# Environment setup (integration pass — later)

Until the final integration pass, Pöü runs fully in the browser with `localStorage` for workspaces, tasks, contacts, events, and drafts.

## Local dev

```bash
cd web
npm install
npm run dev -- -p 3001
```

## When you connect real services

1. **Supabase** — `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only). Run SQL in `supabase/migrations/`.
2. **Groq (agent)** — `GROQ_API_KEY` in `.env.local` (never `NEXT_PUBLIC_*`). Optional: `GROQ_MODEL`, `GROQ_VISION_MODEL`. Restart dev after changing.
3. **Gmail** — see `INTEGRATIONS.md` for Google OAuth variables.
4. **Netlify** — attach the same env vars in the site dashboard; use `netlify.toml` in this folder with the Next.js plugin.

## GitHub

Push the `web` folder (or monorepo root with `base = "web"` in Netlify). Do not commit `.env.local`.