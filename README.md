# HTML in Canvas Example

A small Vite, React, and Three.js demo comparing two ways to build a magnifying effect over text.

## Examples

- **HTML-in-Canvas / HTMLTexture**: uses the latest HTML-in-Canvas shape when available, with a selectable HTML fallback. The text remains semantic HTML, so it can be selected, highlighted, read by screen readers, and inspected by automation or AI agents.
- **Bitmap CanvasTexture**: draws text into an offscreen canvas, uploads it to Three.js as a texture, and magnifies the pixels in a shader. This is portable, but the visible text is not selectable DOM text.

## Run locally

```bash
npm install
npm run dev
```

Then open the local Vite URL, usually `http://127.0.0.1:5173/`.

## Build

```bash
npm run build
```
