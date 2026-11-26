# Stack Atlas — Linux · Node.js · Nginx · PM2 · TLS

A single-page, bilingual (English ⇄ नेपाली) technical blog post that explains each layer of a typical modern web deployment stack, then shows how the layers connect through a live animated request flow.

## Files

- `index.html` — semantic article markup, inline SVG icon sprite, diagrams, code samples, and translations
- `styles.css` — design system, light/dark themes, responsive layout, animations, and callouts
- `script.js` — language toggle, theme toggle, copy buttons, scroll reveal, active table of contents, and request-flow animation

## Features

- Beginner-friendly explanations with analogies, user stories, diagrams, and key takeaways
- Critical “connection” section with an animated **User → TLS → Nginx → Node.js → PM2 → Linux** request flow
- English ⇄ Nepali language toggle with natural Nepali copy
- Dark/light theme toggle with persisted preference
- Syntax-highlighted code blocks with copy buttons (and a manual-copy fallback)
- Sticky table of contents with active-section highlighting
- Responsive, mobile-first layout and reduced-motion support
- Semantic HTML, ARIA labels, keyboard navigation, and a skip link

## Run locally

Open `index.html` in a browser, or serve the folder with any static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

No build step or package installation is required.
