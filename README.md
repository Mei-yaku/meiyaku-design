# Meiyaku Design

Portfolio site for Meiyaku Design (Covenant Ajigbotosho). A single-page static
site: plain HTML, CSS and JavaScript with no build step.

## Structure

```
.
├── index.html            The whole page
├── assets/
│   ├── css/style.css     Styles
│   ├── js/script.js      Scroll reveals, carousels, FAQ, footer reveal
│   └── images/
│       └── <project>/slideN.webp   Project carousel slides
└── README.md
```

Asset paths in `index.html` are relative (`assets/...`), so the site works
when opened straight from disk and when served from any host.

## Run locally

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

## Deploy (Vercel)

No build step and no `vercel.json` are needed.

- Framework Preset: **Other**
- Root Directory: leave **empty** (the repo root)
- Build Command and Output Directory: leave empty

## Add or change a project

1. Put the slides in `assets/images/<project-name>/` as `slide1.webp`, `slide2.webp`, and so on.
2. Copy an existing `<article class="… carousel-article …">` block in `index.html`.
3. Update the title, tags, description, and each `<img>` `src`, `alt`, `width` and `height`
   (use the image's real pixel size so the page doesn't shift while loading).

Tip: export slides as WebP and keep each under about 300 KB.
