# EMI Calculator

A minimalist loan EMI calculator in Indian rupees. Ten tools: EMI, repayment schedule (with Excel download), prepayment planner, loan comparison, affordability check, rate change check, education loan planner (payout in parts, moratorium, interest while studying, rising floating rate, present value), tax saving under Section 80E, return on your degree (NPV, IRR, payback) and invest or prepay.

Built with React, Vite, Tailwind CSS and Framer Motion. No server needed: it is a static site that runs free on GitHub Pages.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # opens a live-reloading site at http://localhost:5173
npm test         # checks the maths (₹25,00,000 at 8.1% for 24 years = ₹19,715 EMI)
npm run build    # makes the final site in the dist/ folder
```

## Publish on GitHub Pages

The file `.github/workflows/deploy.yml` builds and publishes the site every time you push to the `main` branch.

1. Create a new empty repository on GitHub (no README).
2. Push this folder to it:
   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```
3. On GitHub open the repository, go to **Settings → Pages**, and under **Build and deployment → Source** choose **GitHub Actions**.
4. Open the **Actions** tab, and re-run the "Deploy to GitHub Pages" workflow if the first run happened before step 3.
5. Your site will be live at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

## Design rules

- Four colours per mode: `#FFFFFF`, `#000000`, a grey for body text and `#1F6FEB` (accent). Dark mode swaps background and headings and uses a lighter body grey (`#A3A3A3`, 8.3:1 on black; light mode uses `#757575`, 4.6:1 on white). Tailwind's default colours are removed in `src/index.css`, so nothing else can be used by accident.
- One font: Inter, self-hosted.
- Motion (Framer Motion) shares one set of timings in `src/components/motion.js`: soft springs with no bounce, staggered reveals, and exits faster than entrances. Everything is instant for people who turn on "reduce motion" on their device.
  - Rolling digits on headline figures (`RollingINR` in `src/components/ui.jsx`)
  - Sliding tab indicator, tool cross-fade and staggered results (`src/App.jsx`, `ui.jsx`)
  - Per-tool visuals in `src/components/visuals.jsx`: loan ring (EMI), self-drawing balance curve with a draggable year marker (Schedule), tear-off desk calendar showing the last EMI month, with pages peeling away as a part payment shortens the loan (Prepayment), side-by-side growing bars and a sliding "Cheaper" frame (Compare), salary bar with a safe-limit marker (Affordability), centre-zero change beam (Rate change)
  - Micro-interactions: slider thumbs grow when grabbed, buttons press in, the download arrow turns into a tick, the dark theme spreads out as a circle from the toggle, and FAQ answers open smoothly
- The maths lives in `src/lib/finance.js` and is tested in `src/lib/finance.test.js`.
