import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const padding = 72;

function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) lines.push(line);
  return lines;
}

function drawTextTexture(article, width, height, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f8f4ea';
  ctx.fillRect(0, 0, width, height);

  const readableWidth = Math.min(870, width - padding * 2);
  const left = (width - readableWidth) / 2;
  let y = Math.max(92, height * 0.14);

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#191713';
  const titleSize = Math.max(32, Math.min(58, width * 0.052));
  ctx.font = `700 ${titleSize}px Georgia, "Times New Roman", serif`;
  for (const line of wrapText(ctx, article.title, readableWidth)) {
    ctx.fillText(line, left, y);
    y += titleSize * 1.06;
  }

  y += 18;
  const deckSize = Math.max(17, Math.min(23, width * 0.02));
  ctx.font = `500 ${deckSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = '#5e574c';
  for (const line of wrapText(ctx, article.deck, readableWidth * 0.92)) {
    ctx.fillText(line, left, y);
    y += deckSize * 1.38;
  }

  y += 36;
  const bodySize = Math.max(16, Math.min(21, width * 0.0175));
  ctx.font = `400 ${bodySize}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#25211b';
  for (const paragraph of article.paragraphs) {
    for (const line of wrapText(ctx, paragraph, readableWidth)) {
      ctx.fillText(line, left, y);
      y += bodySize * 1.58;
    }
    y += bodySize * 0.9;
  }

  return canvas;
}

function createBitmapScene(canvas, article, lensSize, zoom, onStatus) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0xf8f4ea, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);
  let texture = null;

  const uniforms = {
    uTexture: { value: null },
    uMouse: { value: new THREE.Vector2(0.5, 0.52) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uLensRadius: { value: lensSize / 2 },
    uZoom: { value: zoom },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uTexture;
      uniform vec2 uMouse;
      uniform vec2 uResolution;
      uniform float uLensRadius;
      uniform float uZoom;
      varying vec2 vUv;

      void main() {
        vec4 base = texture2D(uTexture, vUv);
        vec2 px = (vUv - uMouse) * uResolution;
        float dist = length(px);
        float mask = smoothstep(uLensRadius, uLensRadius - 10.0, dist);
        vec2 lensUv = uMouse + (vUv - uMouse) / uZoom;
        vec4 enlarged = texture2D(uTexture, clamp(lensUv, vec2(0.0), vec2(1.0)));
        vec3 lensPaper = vec3(0.985, 0.965, 0.915);
        vec4 lensColor = vec4(mix(lensPaper, enlarged.rgb, enlarged.a), 1.0);
        vec4 color = mix(base, lensColor, mask);
        float rim = smoothstep(uLensRadius + 2.0, uLensRadius - 1.0, dist)
          - smoothstep(uLensRadius - 8.0, uLensRadius - 14.0, dist);
        color.rgb = mix(color.rgb, vec3(0.08, 0.09, 0.09), rim * 0.42);
        gl_FragColor = color;
      }
    `,
  });

  scene.add(new THREE.Mesh(geometry, material));

  function updateTexture() {
    const rect = canvas.getBoundingClientRect();
    const source = drawTextTexture(
      article,
      Math.max(320, rect.width),
      Math.max(320, rect.height),
      Math.min(window.devicePixelRatio || 1, 2),
    );
    const next = new THREE.CanvasTexture(source);
    next.colorSpace = THREE.SRGBColorSpace;
    next.minFilter = THREE.LinearFilter;
    next.magFilter = THREE.LinearFilter;
    if (texture) texture.dispose();
    texture = next;
    uniforms.uTexture.value = texture;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width, height);
    updateTexture();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();
  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  function moveLens(clientX, clientY, source = 'Pointer') {
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(clientY - rect.top, 0), rect.height);
    uniforms.uMouse.value.set(x / rect.width, 1 - y / rect.height);
    onStatus(`${source} bitmap lens at ${Math.round((x / rect.width) * 100)}%, ${Math.round((y / rect.height) * 100)}%`);
  }

  return {
    moveLens,
    updateSettings(nextLensSize, nextZoom) {
      uniforms.uLensRadius.value = nextLensSize / 2;
      uniforms.uZoom.value = nextZoom;
    },
    dispose() {
      resizeObserver.disconnect();
      renderer.setAnimationLoop(null);
      geometry.dispose();
      material.dispose();
      if (texture) texture.dispose();
      renderer.dispose();
    },
  };
}

export function BitmapCanvasMagnifier({ article, lensSize, onStatus, zoom }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    sceneRef.current = createBitmapScene(canvasRef.current, article, lensSize, zoom, onStatus);
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [article, onStatus]);

  useEffect(() => {
    sceneRef.current?.updateSettings(lensSize, zoom);
  }, [lensSize, zoom]);

  return (
    <div className="canvas-frame bitmap-frame">
      <canvas
        ref={canvasRef}
        id="bitmap-canvas"
        className="bitmap-canvas"
        tabIndex="0"
        aria-labelledby="bitmap-canvas-title"
        onPointerMove={(event) => sceneRef.current?.moveLens(event.clientX, event.clientY)}
      >
        <article>
          <h2 id="bitmap-canvas-title">{article.title}</h2>
          <p>{article.deck}</p>
          {article.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </article>
      </canvas>
    </div>
  );
}
