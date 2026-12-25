/* The water of the home page's drawings is made of grains. A grain is a round dot that keeps its size: water
   that speeds up has more of them, never longer ones. */

/** Draws one grain in the current fill. At a few pixels two crossed bars are a round dot, and there are
    thousands in every frame: this is many times faster than an arc or a picture for each. */
export function grain(g, x, y, across) {
  const bar = across * 0.62;
  g.fillRect(x - bar / 2, y - across / 2, bar, across);
  g.fillRect(x - across / 2, y - bar / 2, across, bar);
}
