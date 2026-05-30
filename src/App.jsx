import { useCallback, useId, useMemo, useState } from 'react';
import { BitmapCanvasMagnifier } from './BitmapCanvasMagnifier.jsx';
import { HtmlInCanvasMagnifier } from './CanvasMagnifier.jsx';

const articles = {
  html: {
    title: 'HTML-in-Canvas keeps text in the document',
    deck:
      'The origin-trial path lets a canvas own a real HTML subtree, then lets Three.js sample that subtree as a texture.',
    paragraphs: [
      'This example follows Chrome’s HTML-in-Canvas model: a canvas marked with layoutsubtree contains semantic HTML, and Three.js uses HTMLTexture when the browser exposes the WebGL texElementImage2D path. The lens renders magnified text on an opaque paper background so the enlarged words remain legible.',
      'When the native API is not available, the demo falls back to layered selectable HTML with a Three.js rim and highlight pass. The visible source text still lives as headings and paragraphs, and the magnified duplicate is hidden from assistive technology so it is not announced twice.',
      'Use the pointer to move the lens. In fallback mode, drag across the article to select text normally; focus the article and use arrow keys to move the lens from the keyboard.',
    ],
  },
  bitmap: {
    title: 'Bitmap canvas turns text into pixels',
    deck:
      'This comparison renders the same kind of reading surface into a CanvasTexture before the shader magnifies it.',
    paragraphs: [
      'The bitmap example draws every line into an offscreen 2D canvas, uploads that canvas to Three.js as a texture, and magnifies the sampled pixels inside the circular lens. The opaque lens background is part of the shader, so the enlarged text does not blend into the base paragraph.',
      'This approach is portable and predictable because it only depends on today’s CanvasTexture and shader APIs. The tradeoff is that the words in the WebGL canvas are pixels, not DOM text, so pointer selection and direct screen-reader access are not available on the rendered surface.',
      'Use this version when you want a visual-only texture pipeline, custom shader control, or a fallback for browsers that do not expose the experimental HTML-in-Canvas APIs.',
    ],
  },
};

function StepButton({ children, onClick, ariaLabel }) {
  return (
    <button className="tool-button" type="button" onClick={onClick} aria-label={ariaLabel}>
      {children}
    </button>
  );
}

export default function App() {
  const instructionsId = useId();
  const statusId = useId();
  const [zoom, setZoom] = useState(2.45);
  const [lensSize, setLensSize] = useState(218);
  const [status, setStatus] = useState('Magnifier centered');
  const [example, setExample] = useState('html');

  const textDocument = useMemo(() => articles[example], [example]);

  const updateZoom = useCallback((delta) => {
    setZoom((value) => Number(Math.min(3.5, Math.max(1.35, value + delta)).toFixed(2)));
  }, []);

  const updateLensSize = useCallback((delta) => {
    setLensSize((value) => Math.round(Math.min(310, Math.max(140, value + delta))));
  }, []);

  const resetLens = useCallback(() => {
    setZoom(2.45);
    setLensSize(218);
    setStatus('Magnifier centered');
  }, []);

  return (
    <main className="app-shell">
      <a className="skip-link" href={example === 'html' ? '#selectable-text' : '#bitmap-canvas'}>
        Skip to example
      </a>

      <section className="stage-section" aria-labelledby="app-title">
        <header className="topbar">
          <div>
            <h1 id="app-title">Canvas Text Magnifier</h1>
            <p>Two Three.js approaches to magnifying text</p>
          </div>
          <nav className="toolbar" aria-label="Magnifier controls">
            <StepButton onClick={() => updateZoom(-0.2)} ariaLabel="Decrease magnification">
              - Zoom
            </StepButton>
            <span className="readout" aria-live="polite">
              {zoom.toFixed(2)}x
            </span>
            <StepButton onClick={() => updateZoom(0.2)} ariaLabel="Increase magnification">
              + Zoom
            </StepButton>
            <StepButton onClick={() => updateLensSize(-18)} ariaLabel="Decrease lens size">
              - Lens
            </StepButton>
            <span className="readout" aria-live="polite">
              {lensSize}px
            </span>
            <StepButton onClick={() => updateLensSize(18)} ariaLabel="Increase lens size">
              + Lens
            </StepButton>
            <StepButton onClick={resetLens} ariaLabel="Reset magnifier">
              Reset
            </StepButton>
          </nav>
        </header>

        <div className="example-tabs" role="tablist" aria-label="Magnifier examples">
          <button
            type="button"
            role="tab"
            aria-selected={example === 'html'}
            className="tab-button"
            onClick={() => {
              setExample('html');
              setStatus('HTML-in-Canvas example selected');
            }}
          >
            HTML-in-Canvas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={example === 'bitmap'}
            className="tab-button"
            onClick={() => {
              setExample('bitmap');
              setStatus('Bitmap canvas example selected');
            }}
          >
            Bitmap Canvas
          </button>
        </div>

        <p className="sr-only" id={instructionsId}>
          The HTML-in-Canvas example uses the origin-trial API when the browser exposes it and a
          selectable HTML fallback otherwise. The bitmap canvas example renders text as pixels and
          is not selectable.
        </p>

        {example === 'html' ? (
          <HtmlInCanvasMagnifier
            article={textDocument}
            describedBy={`${instructionsId} ${statusId}`}
            lensSize={lensSize}
            onStatus={setStatus}
            zoom={zoom}
          />
        ) : (
          <BitmapCanvasMagnifier
            article={textDocument}
            lensSize={lensSize}
            onStatus={setStatus}
            zoom={zoom}
          />
        )}

        <div className="statusbar" role="status" id={statusId} aria-live="polite">
          {status}
        </div>
      </section>
    </main>
  );
}
