# Caring Calendar (adarei.com)

A tiny, **free, privacy-friendly** web app to schedule caring moments (movie night, evening walk, call, etc.) with someone you love.

- **No hosting cost** — works on GitHub Pages / any static host
- **No login or database** — everything is saved in the browser (localStorage)
- **Export .ics** — add events to any calendar app
- **Add to Google Calendar** — one click
- **Share plan** — creates a special link encoding your current plan in the URL (no backend)

## Quick Start (GitHub Pages)

1. Create a GitHub repo (e.g., `adarei-caring-calendar`).
2. Upload `index.html` and `script.js`.
3. In repo settings → Pages → set **Source: Deploy from a branch**, folder **/ (root)**, branch **main**.
4. Your site will be live at `https://<username>.github.io/<repo>/`.
5. Point your domain **adarei.com** to GitHub Pages (via Cloudflare or your DNS registrar).

## How Share Links Work

- Click **Share plan** → a link like `https://.../#data=<LONGCODE>` is copied.
- Send this link to your partner. When they open it, their browser imports the plan and stores it locally.
- No data goes to a server; the link itself carries the plan data (Base64 JSON).

## Notes

- Works offline after first load.
- You can customize quick ideas and visuals in `script.js` & `index.html`.
