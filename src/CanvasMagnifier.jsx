import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';

function detectHtmlInCanvasSupport() {
  if (typeof window === 'undefined') {
    return {
      drawElementImage: false,
      texElementImage2D: false,
    };
  }

  const canvas2d = window.CanvasRenderingContext2D?.prototype;
  const webgl2 = window.WebGL2RenderingContext?.prototype;

  return {
    drawElementImage: Boolean(canvas2d && 'drawElementImage' in canvas2d),
    texElementImage2D: Boolean(webgl2 && 'texElementImage2D' in webgl2),
    threeHTMLTexture: Boolean(THREE.HTMLTexture),
  };
}

function ArticleText({
  article,
  className = '',
  describedBy,
  id,
  labelledBy,
  inertClone = false,
  onKeyDown,
  outerRef,
  style,
}) {
  const hiddenProps = inertClone
    ? {
        'aria-hidden': 'true',
        inert: '',
      }
    : {};

  return (
    <article
      className={`text-surface ${className}`}
      id={id}
      ref={outerRef}
      tabIndex={inertClone ? undefined : 0}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onKeyDown={onKeyDown}
      style={style}
      {...hiddenProps}
    >
      <h2 id={labelledBy}>{article.title}</h2>
      <p className="text-deck">{article.deck}</p>
      {article.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </article>
  );
}

function createLensRenderer(canvas, lensSize) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);

  const uniforms = {
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uLensRadius: { value: lensSize / 2 },
    uActive: { value: 1 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 uMouse;
      uniform vec2 uResolution;
      uniform float uLensRadius;
      uniform float uActive;
      varying vec2 vUv;

      void main() {
        vec2 pixel = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);
        vec2 center = vec2(uMouse.x * uResolution.x, uMouse.y * uResolution.y);
        vec2 delta = pixel - center;
        float dist = length(delta);

        float fill = smoothstep(uLensRadius, uLensRadius - 10.0, dist);
        float rim = smoothstep(uLensRadius + 2.0, uLensRadius - 1.0, dist)
          - smoothstep(uLensRadius - 9.0, uLensRadius - 15.0, dist);
        float innerShadow = smoothstep(uLensRadius - 4.0, uLensRadius - 28.0, dist)
          * (1.0 - smoothstep(uLensRadius - 34.0, uLensRadius - 2.0, dist));
        float glint = smoothstep(uLensRadius * 0.52, 0.0, length(delta - vec2(-uLensRadius * 0.26, -uLensRadius * 0.28)));

        vec3 color = vec3(0.96, 0.985, 1.0);
        color = mix(color, vec3(0.03, 0.04, 0.04), rim * 0.68);
        color = mix(color, vec3(0.12, 0.14, 0.14), innerShadow * 0.16);
        color = mix(color, vec3(1.0), glint * 0.38);

        float alpha = (fill * 0.08 + rim * 0.8 + glint * 0.18) * uActive;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });

  scene.add(new THREE.Mesh(geometry, material));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width, height);
  }

  function render() {
    renderer.render(scene, camera);
  }

  resize();
  renderer.setAnimationLoop(render);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  return {
    moveLens(x, y) {
      const rect = canvas.getBoundingClientRect();
      uniforms.uMouse.value.set(x / rect.width, y / rect.height);
      uniforms.uActive.value = 1;
    },
    setActive(active) {
      uniforms.uActive.value = active ? 1 : 0.82;
    },
    updateLensSize(nextLensSize) {
      uniforms.uLensRadius.value = nextLensSize / 2;
    },
    dispose() {
      resizeObserver.disconnect();
      renderer.setAnimationLoop(null);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

function createNativeHtmlTextureScene(canvas, htmlElement, lensSize, zoom, onStatus) {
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
  const texture = new THREE.HTMLTexture(htmlElement);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const uniforms = {
    uTexture: { value: texture },
    uMouse: { value: new THREE.Vector2(0.5, 0.52) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uLensRadius: { value: lensSize / 2 },
    uZoom: { value: zoom },
  };

  const geometry = new THREE.PlaneGeometry(2, 2);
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

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width, height);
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
    onStatus(`${source} HTMLTexture lens at ${Math.round((x / rect.width) * 100)}%, ${Math.round((y / rect.height) * 100)}%`);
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
      texture.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

function NativeHtmlTextureMagnifier({ article, describedBy, lensSize, onStatus, zoom }) {
  const canvasRef = useRef(null);
  const sourceRef = useRef(null);
  const sceneRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !sourceRef.current) return undefined;
    sceneRef.current = createNativeHtmlTextureScene(
      canvasRef.current,
      sourceRef.current,
      lensSize,
      zoom,
      onStatus,
    );
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [article, onStatus]);

  useEffect(() => {
    sceneRef.current?.updateSettings(lensSize, zoom);
  }, [lensSize, zoom]);

  return (
    <canvas
      ref={canvasRef}
      className="canvas-frame native-html-canvas"
      layoutsubtree=""
      tabIndex="0"
      aria-describedby={describedBy}
      aria-label="Native HTML-in-Canvas magnifier using Three.js HTMLTexture"
      onPointerMove={(event) => sceneRef.current?.moveLens(event.clientX, event.clientY)}
    >
      <ArticleText
        article={article}
        className="native-source-text"
        id="selectable-text"
        labelledBy="native-selectable-text-title"
        outerRef={sourceRef}
      />
    </canvas>
  );
}

function SelectableHtmlFallbackMagnifier({ article, describedBy, lensSize, onStatus, zoom }) {
  const canvasRef = useRef(null);
  const frameRef = useRef(null);
  const sourceRef = useRef(null);
  const sceneRef = useRef(null);
  const [lens, setLens] = useState({ x: 0, y: 0 });
  const [sourceBox, setSourceBox] = useState({ left: 0, top: 0, width: 1 });
  const supportRef = useRef(detectHtmlInCanvasSupport());

  const measure = useCallback(() => {
      if (!frameRef.current || !sourceRef.current) return;

    const frame = frameRef.current.getBoundingClientRect();
    const source = sourceRef.current.getBoundingClientRect();

    setSourceBox({
      left: source.left - frame.left,
      top: source.top - frame.top,
      width: source.width,
    });

    setLens((current) => {
      if (current.x && current.y) return current;
      return {
        x: frame.width * 0.52,
        y: frame.height * 0.48,
      };
    });
  }, []);

  const moveLens = useCallback(
    (clientX, clientY, source = 'Pointer') => {
      if (!frameRef.current) return;

      const rect = frameRef.current.getBoundingClientRect();
      const x = Math.min(Math.max(clientX - rect.left, 0), rect.width);
      const y = Math.min(Math.max(clientY - rect.top, 0), rect.height);

      setLens({ x, y });
      sceneRef.current?.moveLens(x, y);
      onStatus(`${source} lens at ${Math.round((x / rect.width) * 100)}%, ${Math.round((y / rect.height) * 100)}%`);
    },
    [onStatus],
  );

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    if (!frameRef.current || !sourceRef.current) return undefined;

    const observer = new ResizeObserver(measure);
    observer.observe(frameRef.current);
    observer.observe(sourceRef.current);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  useEffect(() => {
    if (!canvasRef.current) return undefined;

    sceneRef.current = createLensRenderer(canvasRef.current, lensSize);
    sceneRef.current.moveLens(lens.x || 1, lens.y || 1);

    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.updateLensSize(lensSize);
  }, [lensSize]);

  useEffect(() => {
    if (lens.x && lens.y) {
      sceneRef.current?.moveLens(lens.x, lens.y);
    }
  }, [lens]);

  const handlePointerMove = useCallback(
    (event) => {
      moveLens(event.clientX, event.clientY);
    },
    [moveLens],
  );

  const handlePointerLeave = useCallback(() => {
    sceneRef.current?.setActive(false);
    onStatus('Magnifier paused near last position');
  }, [onStatus]);

  const handleKeyDown = useCallback(
    (event) => {
      if (!frameRef.current) return;

      const rect = frameRef.current.getBoundingClientRect();
      const step = event.shiftKey ? 54 : 24;
      let nextX = lens.x;
      let nextY = lens.y;

      if (event.key === 'ArrowLeft') nextX -= step;
      else if (event.key === 'ArrowRight') nextX += step;
      else if (event.key === 'ArrowUp') nextY -= step;
      else if (event.key === 'ArrowDown') nextY += step;
      else if (event.key === 'Home') {
        nextX = rect.width / 2;
        nextY = rect.height / 2;
      } else {
        return;
      }

      event.preventDefault();
      moveLens(rect.left + nextX, rect.top + nextY, 'Keyboard');
    },
    [lens, moveLens],
  );

  const lensStyle = {
    width: `${lensSize}px`,
    height: `${lensSize}px`,
    transform: `translate(${lens.x - lensSize / 2}px, ${lens.y - lensSize / 2}px)`,
  };

  const cloneStyle = {
    left: `${lensSize / 2 - (lens.x - sourceBox.left) * zoom}px`,
    top: `${lensSize / 2 - (lens.y - sourceBox.top) * zoom}px`,
    width: `${sourceBox.width}px`,
    transform: `scale(${zoom})`,
  };

  return (
    <div
      className="canvas-frame"
      ref={frameRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-native-html-canvas={
        supportRef.current.drawElementImage || supportRef.current.texElementImage2D ? 'available' : 'fallback'
      }
    >
      <ArticleText
        article={article}
        className="source-text"
        describedBy={describedBy}
        id="selectable-text"
        labelledBy="selectable-text-title"
        onKeyDown={handleKeyDown}
        outerRef={sourceRef}
      />
      <canvas ref={canvasRef} className="magnifier-canvas" aria-hidden="true" />
      <div className="glass-lens" style={lensStyle} aria-hidden="true">
        <ArticleText
          article={article}
          className="lens-text-copy"
          labelledBy="lens-copy-title"
          inertClone
          style={cloneStyle}
        />
      </div>
    </div>
  );
}

export function HtmlInCanvasMagnifier(props) {
  const [support, setSupport] = useState(() => detectHtmlInCanvasSupport());

  useEffect(() => {
    setSupport(detectHtmlInCanvasSupport());
  }, []);

  if (support.texElementImage2D && support.threeHTMLTexture) {
    return <NativeHtmlTextureMagnifier {...props} />;
  }

  return <SelectableHtmlFallbackMagnifier {...props} />;
}
