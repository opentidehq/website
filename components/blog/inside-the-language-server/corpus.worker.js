import { drawCurrent } from './corpus.current';

/* Draws the public queries away from the page, with the very calls the page would make. */

const canvas = new OffscreenCanvas(1, 1);
const g = canvas.getContext('2d');

self.onmessage = ({ data: { width, height, ratio, at } }) => {
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  g.scale(ratio, ratio);
  drawCurrent(g, width, height, at);
  const picture = canvas.transferToImageBitmap();
  self.postMessage(picture, [picture]);
};
