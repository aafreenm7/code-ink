const ACCENT = '#b6a1ff';

export function drawPortraitFrame(canvas, field, cells, settings, {
  mode = 'wave', time = 0, intensity = 0.6, pointer = null, cursor = null, cursorTime = 0,
  cursorIntensity = intensity, pixelRatio, readFrequently = false,
} = {}) {
  if (!canvas) return;
  const { w, h, out } = field;
  const cellWidth = settings.fontSize * 0.6;
  const cellHeight = cellWidth / 0.55;
  const ratio = pixelRatio || Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(w * cellWidth * ratio));
  const height = Math.max(1, Math.round(h * cellHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const aspectRatio = `${w * cellWidth} / ${h * cellHeight}`;
  if (canvas.style.aspectRatio !== aspectRatio) canvas.style.aspectRatio = aspectRatio;

  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: readFrequently });
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = settings.bg;
  context.fillRect(0, 0, w * cellWidth, h * cellHeight);
  context.textBaseline = 'middle';

  for (let row = 0; row < h; row++) {
    for (let column = 0; column < w; column++) {
      const index = row * w + column;
      const brightness = out[index];
      const cell = cells[index];
      if (brightness < 0.07 || !cell || cell.ch === ' ') continue;

      const motion = getMotion(mode, time, intensity, column, row, pointer, w, h);
      const cursorMotion = getCursorMotion(cursor, cursorTime, cursorIntensity, column, row);
      const flowAccent = mode === 'flow' && motion.accent;
      context.globalAlpha = 0.1 + 0.9 * brightness * brightness;
      context.fillStyle = flowAccent ? ACCENT : settings.fg;
      context.font = `${brightness > 0.75 ? 700 : 400} ${settings.fontSize}px ui-monospace, Menlo, Consolas, monospace`;
      context.fillText(
        cell.ch,
        column * cellWidth + motion.x + cursorMotion.x,
        (row + 0.5) * cellHeight + motion.y + cursorMotion.y,
      );
    }
  }
  context.globalAlpha = 1;
}

export function createPortraitFrameLoop(canvas, configRef) {
  let frameId = null;
  let previousFrame = null;

  const render = now => {
    frameId = null;
    const config = configRef.current;
    if (!canvas || !config) return;

    if (config.playing) {
      const delta = previousFrame === null ? 0 : Math.min((now - previousFrame) / 1000, 0.1);
      config.clock.current.seconds += delta * config.speed;
    }
    previousFrame = now;

    const cursor = config.cursorRef.current;
    drawPortraitFrame(canvas, config.field, config.cells, config.settings, {
      mode: config.playing ? config.mode : 'still',
      time: config.clock.current.seconds,
      intensity: config.playing ? config.intensity : 0,
      pointer: cursor?.inside ? cursor : null,
      cursor: config.cursorMotionEnabled ? cursor : null,
      cursorTime: now,
      cursorIntensity: config.intensity,
    });

    const cursorIsSettling = config.cursorMotionEnabled && cursor && now - cursor.lastMovedAt < 900;
    if (config.playing || cursorIsSettling) frameId = requestAnimationFrame(render);
    else previousFrame = null;
  };

  return {
    wake() {
      if (frameId === null) frameId = requestAnimationFrame(render);
    },
    stop() {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      previousFrame = null;
    },
  };
}

function getCursorMotion(cursor, now, intensity, column, row) {
  if (!cursor || !intensity) return { x: 0, y: 0 };
  const age = Math.max(0, (now - cursor.lastMovedAt) / 1000);
  if (age >= 0.9) return { x: 0, y: 0 };

  const dx = column - cursor.x;
  const dy = row - cursor.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);
  const spatialFalloff = Math.exp(-(distance * distance) / (2 * 8 * 8));
  const temporalFalloff = Math.exp(-age * 4.5);
  const wave = Math.cos(distance * 0.75 - age * 9);
  const displacement = wave * spatialFalloff * temporalFalloff * intensity * 3.2;
  return {
    x: Math.cos(angle) * displacement,
    y: Math.sin(angle) * displacement,
  };
}

function getMotion(mode, time, intensity, column, row, pointer, width, height) {
  if (!intensity || mode === 'still') return { x: 0, y: 0, accent: false };
  if (mode === 'ripple') {
    const originX = pointer?.x ?? width / 2;
    const originY = pointer?.y ?? height / 2;
    const dx = column - originX;
    const dy = row - originY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const wave = Math.sin(distance * 0.24 - time * 3.2) / (1 + distance * 0.025);
    return {
      x: Math.cos(angle) * wave * intensity * 1.35,
      y: Math.sin(angle) * wave * intensity * 1.35,
      accent: false,
    };
  }
  if (mode === 'flow') {
    const phase = row * 0.16 + column * 0.035 - time * 1.25;
    const band = Math.sin(phase);
    return {
      x: Math.sin(phase * 0.7) * intensity * 0.55,
      y: band * intensity * 0.72,
      accent: band > 0.94,
    };
  }
  const phase = time * 1.7 + column * 0.09 + row * 0.055;
  return {
    x: Math.sin(phase) * intensity * 0.75,
    y: Math.cos(phase * 0.8) * intensity * 0.65,
    accent: false,
  };
}
