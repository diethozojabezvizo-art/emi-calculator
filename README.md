# EMI Calculator

A minimalist loan EMI calculator in Indian rupees. Six tools: EMI (with processing fee and true interest rate, step-up EMI, how much of your salary goes to EMI and a shareable link), repayment schedule (first EMI month, last EMI date, rows by financial year, Excel download with every month), prepayment planner (once, every year or every month; lower the loan years or the EMI), loan comparison, education loan planner (fees added term by term, other amounts added when taken, course plus a moratorium of 0 to 3 years (1 by default) with simple interest, interest paid month by month while studying, optional 3% PM-Vidyalaxmi subsidy, floating-rate changes from any month (keep the EMI and end earlier or later, or change the EMI), and Section 80E tax saving from the actual interest) and course ROI (payback years and yearly return against the Nifty 50).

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
  - Per-tool visuals in `src/components/visuals.jsx`: loan ring (EMI), self-drawing balance curve with a draggable year marker (Schedule), tear-off desk calendar showing the last EMI month, with pages peeling away as a part payment shortens the loan (Prepayment), side-by-side growing bars and a sliding "Cheaper" frame (Compare), salary bar with a safe-limit marker (EMI salary check)
  - Micro-interactions: slider thumbs grow when grabbed, buttons press in, the download arrow turns into a tick, the dark theme spreads out as a circle from the toggle, and FAQ answers open smoothly
- The maths lives in `src/lib/finance.js` and is tested in `src/lib/finance.test.js`.
