import { applyPalette, GIFEncoder, quantize } from 'gifenc';

let encoder;
let palette;
let dimensions;
let totalFrames;
let frameIndex = 0;
let delay;

self.onmessage = event => {
  const message = event.data;
  try {
    if (message.type === 'start') {
      dimensions = { width: message.width, height: message.height };
      totalFrames = message.totalFrames;
      delay = message.delay;
      encoder = GIFEncoder();
      return;
    }

    if (message.type !== 'frame' || !encoder) return;
    const rgba = new Uint8ClampedArray(message.pixels);
    if (!palette) palette = quantize(rgba, 256);
    const indexed = applyPalette(rgba, palette);
    encoder.writeFrame(indexed, dimensions.width, dimensions.height, {
      ...(frameIndex === 0 ? { palette, delay, repeat: 0 } : { delay }),
    });
    frameIndex++;
    self.postMessage({ type: 'progress', frames: frameIndex, totalFrames });

    if (frameIndex === totalFrames) {
      encoder.finish();
      const bytes = encoder.bytes();
      self.postMessage({ type: 'done', bytes }, [bytes.buffer]);
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message || 'GIF encoding failed.' });
  }
};
