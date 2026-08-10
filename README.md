# PThanh Personal Hub v6

React/Vite Personal Hub with Supabase Auth + cloud sync for GPA, forecasts, utilities, debts and maintenance.

## GitHub Pages
Repository variables required:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The included GitHub Actions workflow passes these variables to Vite during build.

## Cloud behavior
- Sign in with the Supabase user created in Authentication.
- First login: if cloud state is empty, current local V5 data is uploaded automatically.
- Later changes are cached locally and synced to `public.personal_hub_state`.
- Returning to the app or another device pulls cloud data.
- JSON export/import remains available as a private backup mechanism.
