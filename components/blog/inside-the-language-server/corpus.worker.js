import { drawCurrent } from './corpus.current';

/* Draws the public queries away from the page, with the very calls the page would make. */

/** @type {OffscreenCanvas} */
let canvas;

self.onmessage = ({ data }) => {
  if (data instanceof OffscreenCanvas) {
    canvas = data;
    return;
  }
  // an `Order`, see away.ts
  const { width, height, ratio, at } = data;
  const g = canvas.getContext('2d');
  const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== across || canvas.height !== down) [canvas.width, canvas.height] = [across, down];
  g.clearRect(0, 0, across, down);
  g.save();
  g.scale(ratio, ratio);
  drawCurrent(g, width, height, at);
  g.restore();
  self.postMessage(null);
};
