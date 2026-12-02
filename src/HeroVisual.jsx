import { useEffect, useMemo, useRef } from 'react';
import { drawPortraitFrame } from './animation.js';
import { demoPortrait, layout, SAMPLE, sampleBrightness } from './engine.js';

const DEMO_SETTINGS = {
  brightness: 0,
  contrast: 1.4,
  fontSize: 8,
  fg: '#d8cbff',
  bg: '#0a0a0a',
};

const GLYPHS = '{}<>/;:01+=[]';

export function HeroCursorField({ targetRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const target = targetRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !target || !context) return undefined;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frameId = null;
    let pointer = null;
    let width = 0;
    let height = 0;
    let ratio = 1;

    const draw = now => {
      frameId = null;
      if (pointer && now - pointer.lastMovedAt >= 850) pointer = null;
      context.clearRect(0, 0, width, height);
      context.font = '11px ui-monospace, Menlo, Consolas, monospace';
      context.textBaseline = 'middle';

      const stepX = 28;
      const stepY = 26;
      const age = pointer ? (now - pointer.lastMovedAt) / 1000 : 1;
      const temporalFalloff = Math.exp(-age * 2.8);

      for (let row = 0; row * stepY < height; row++) {
        for (let column = 0; column * stepX < width; column++) {
          const x = column * stepX + 8;
          const y = row * stepY + 13;
          let drawX = x;
          let drawY = y;
          let alpha = 0.075;

          if (pointer && !preference.matches) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const spatialFalloff = Math.exp(-(distance * distance) / (2 * 105 * 105));
            const angle = Math.atan2(dy, dx);
            const displacement = Math.sin(distance * 0.055 - age * 8) * spatialFalloff * temporalFalloff * 7;
            drawX += Math.cos(angle) * displacement;
            drawY += Math.sin(angle) * displacement;
            alpha += spatialFalloff * temporalFalloff * 0.075;
          }

          context.fillStyle = `rgba(182, 161, 255, ${alpha})`;
          const glyphIndex = (column * 7 + row * 11) % GLYPHS.length;
          context.fillText(GLYPHS[glyphIndex], drawX, drawY);
        }
      }

      if (pointer) frameId = requestAnimationFrame(draw);
    };

    const scheduleDraw = () => {
      if (frameId === null) frameId = requestAnimationFrame(draw);
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      ratio = Math.min(1.5, window.devicePixelRatio || 1);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      scheduleDraw();
    };

    const move = event => {
      if (preference.matches || event.pointerType === 'touch') return;
      const bounds = canvas.getBoundingClientRect();
      pointer = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
        lastMovedAt: performance.now(),
      };
      scheduleDraw();
    };

    const leave = () => {
      if (pointer) pointer.lastMovedAt = performance.now();
      scheduleDraw();
    };

    const updatePreference = () => {
      if (preference.matches) pointer = null;
      scheduleDraw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerleave', leave);
    if (preference.addEventListener) preference.addEventListener('change', updatePreference);
    else preference.addListener(updatePreference);
    resize();

    return () => {
      observer.disconnect();
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerleave', leave);
      if (preference.removeEventListener) preference.removeEventListener('change', updatePreference);
      else preference.removeListener(updatePreference);
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [targetRef]);

  return <canvas ref={canvasRef} className="hero-field" aria-hidden="true" />;
}

export function HeroDemo() {
  const canvasRef = useRef(null);
  const portrait = useMemo(() => {
    const field = sampleBrightness(demoPortrait(), 82, DEMO_SETTINGS);
    return { field, cells: layout(field, SAMPLE) };
  }, []);

  useEffect(() => {
    drawPortraitFrame(canvasRef.current, portrait.field, portrait.cells, DEMO_SETTINGS, {
      mode: 'still',
      intensity: 0,
    });
  }, [portrait]);

  return (
    <figure className="hero-demo" aria-label="Illustrative code portrait made from sample snippets">
      <div className="hero-demo-meta">
        <span>PORTRAIT STUDY / 001</span>
        <span aria-hidden="true">CODE → FORM</span>
      </div>
      <div className="hero-demo-stage">
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <figcaption>
        <span>DEMO / SAMPLE SNIPPETS</span>
        <span>An example portrait; connect a profile to make it yours.</span>
      </figcaption>
    </figure>
  );
}
