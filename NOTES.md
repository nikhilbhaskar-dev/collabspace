# CollabSpace notes

## Setup
- Web on Vercel, API on Render, Postgres on Neon.
- Local: `npm run dev`. API tests: `npm test -w @collabspace/api` (needs the local `collabspace_test` database; see `apps/api/.env.example`).

## 2026-12-30: login did not stick in production
**Symptom:** after sign-up or login, the app showed for a moment, then went back to the login page.

**Root cause:** the page is on `vercel.app` and called the API on `onrender.com`, a different site. The live API sent its session cookie as `SameSite=Lax`, which browsers do not store from a cross-site request like that. Login returned 200, but the next request had no cookie, got 401, and the app signed the user out.

**Fix:** the browser now calls `/api/v1` on the web app's own domain, and `apps/web/vercel.json` forwards it to Render. The cookie is then first-party.

**Why not `SameSite=None`:** Safari and other browsers that block third-party cookies would still fail.
**Tradeoff:** every API call takes one extra hop through Vercel, and the Render URL is written in `vercel.json`.

**Also fixed:** opening or refreshing `/login` directly gave a Vercel 404. `vercel.json` now serves `index.html` for app routes.

**Checked:** web build; sign-up then authenticated requests through a local proxy with the API in production mode.

## Earlier: UI redesign and bug fixes
- `express-rate-limit` added to slow password guessing on login.
- `@fontsource-variable/plus-jakarta-sans` added so the UI font is self-hosted.

## Next
- Deploy the fix (Vercel Root Directory must be `apps/web`, or `vercel.json` is ignored) and test login on the live site.
- `VITE_API_URL` is no longer used; remove it from Vercel.
- Try drag and drop on the board with a real mouse.
- The app polls every 15 seconds; the "Real-time" description in `package.json` is not accurate.
