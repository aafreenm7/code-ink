import { drawPortraitFrame } from './animation.js';

const GIF_FPS = 10;

export function getVideoFormat() {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' ||
      typeof HTMLCanvasElement.prototype.captureStream !== 'function' ||
      typeof MediaRecorder.isTypeSupported !== 'function') return null;
  const formats = [
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
    { mimeType: 'video/mp4', extension: 'mp4' },
  ];
  return formats.find(format => MediaRecorder.isTypeSupported(format.mimeType)) || null;
}

export async function exportGif({
  field, cells, settings, mode, speed, intensity, duration, quality, pointer, onProgress,
}) {
  if (typeof Worker === 'undefined') throw new Error('GIF export requires a browser with Web Worker support.');
  const canvas = createExportCanvas(field, settings, quality);
  const totalFrames = Math.round(duration * GIF_FPS);
  const delay = 1000 / GIF_FPS;
  const worker = new Worker(new URL('./gifEncoder.worker.js', import.meta.url), { type: 'module' });
  let resolveFrame;
  let rejectFrame;
  let resolveComplete;
  let rejectComplete;
  const complete = new Promise((resolve, reject) => {
    resolveComplete = resolve;
    rejectComplete = reject;
  });
  complete.catch(() => {});
  drawPortraitFrame(canvas, field, cells, settings, {
    mode, time: 0, intensity, pointer, pixelRatio: canvas.pixelRatio, readFrequently: true,
  });

  const fail = error => {
    rejectFrame?.(error);
    rejectComplete?.(error);
  };
  worker.onmessage = event => {
    const message = event.data;
    if (message.type === 'progress') {
      onProgress?.(message.frames / totalFrames);
      resolveFrame?.();
      resolveFrame = null;
      rejectFrame = null;
    } else if (message.type === 'done') {
      resolveComplete(new Blob([message.bytes], { type: 'image/gif' }));
    } else if (message.type === 'error') {
      fail(new Error(message.message));
    }
  };
  worker.onerror = () => fail(new Error('The GIF encoder worker stopped unexpectedly.'));

  try {
    worker.postMessage({ type: 'start', width: canvas.width, height: canvas.height, totalFrames, delay });
    for (let frame = 0; frame < totalFrames; frame++) {
      drawPortraitFrame(canvas, field, cells, settings, {
        mode, time: frame / GIF_FPS * speed, intensity, pointer, pixelRatio: canvas.pixelRatio, readFrequently: true,
      });
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.slice();
      const acknowledged = new Promise((resolve, reject) => {
        resolveFrame = resolve;
        rejectFrame = reject;
      });
      worker.postMessage({ type: 'frame', pixels: pixels.buffer }, [pixels.buffer]);
      await acknowledged;
      if (frame % 2 === 0) await new Promise(resolve => window.setTimeout(resolve, 0));
    }
    return await complete;
  } finally {
    worker.terminate();
  }
}

export async function exportVideo({
  field, cells, settings, mode, speed, intensity, duration, quality, pointer, format, onProgress,
}) {
  if (!format) throw new Error('Video export is not supported by this browser.');
  if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw new Error('This browser cannot record a canvas stream. Try a current version of Chrome, Edge, or Firefox.');
  }

  const canvas = createExportCanvas(field, settings, quality);
  const drawAt = elapsed => drawPortraitFrame(canvas, field, cells, settings, {
    mode, time: elapsed * speed, intensity, pointer, pixelRatio: canvas.pixelRatio,
  });
  drawAt(0);
  const stream = canvas.captureStream(30);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: quality > 1 ? 6000000 : 3000000,
    });
  } catch {
    stream.getTracks().forEach(track => track.stop());
    throw new Error(`This browser could not start a ${format.extension.toUpperCase()} recording.`);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let frameId;
    let hardStop;
    let lastProgress = 0;
    const started = performance.now();
    const cleanup = () => {
      if (frameId) cancelAnimationFrame(frameId);
      if (hardStop) window.clearTimeout(hardStop);
      stream.getTracks().forEach(track => track.stop());
    };

    recorder.addEventListener('dataavailable', event => {
      if (event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener('error', () => {
      cleanup();
      reject(new Error('Video recording failed. Try a lower output size or a shorter duration.'));
    }, { once: true });
    recorder.addEventListener('stop', () => {
      cleanup();
      if (!chunks.length) {
        reject(new Error('The browser produced an empty video recording.'));
        return;
      }
      resolve(new Blob(chunks, { type: recorder.mimeType || format.mimeType }));
    }, { once: true });

    try {
      recorder.start(250);
    } catch (error) {
      cleanup();
      reject(new Error(error.message || 'Video recording could not be started.'));
      return;
    }
    hardStop = window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, duration * 1000 + 1000);
    const frame = now => {
      const elapsed = Math.min(duration, (now - started) / 1000);
      drawAt(elapsed);
      if (elapsed - lastProgress >= 0.25 || elapsed >= duration) {
        lastProgress = elapsed;
        onProgress?.(elapsed / duration);
      }
      if (elapsed >= duration) recorder.stop();
      else frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
  });
}

function createExportCanvas(field, settings, quality) {
  const cellWidth = settings.fontSize * 0.6;
  const maxPixelRatio = 1400 / (field.w * cellWidth);
  const pixelRatio = Math.max(0.5, Math.min(quality, maxPixelRatio));
  const canvas = document.createElement('canvas');
  canvas.pixelRatio = pixelRatio;
  return canvas;
}
