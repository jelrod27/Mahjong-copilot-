/**
 * PROTOTYPE — throwaway. See PrototypeVariant.tsx for the question this answers.
 *
 * All this adds is the format: the DOM variants want SVG (crisp at any tile
 * size), but the WebGL path wants PNG — Chrome's createImageBitmap refuses SVG
 * blobs, and drawing an <img> SVG mid-rasterisation intermittently wipes the
 * canvas. Raster is what a texture pipeline wants anyway.
 *
 * The two directories are verified to hold the same stems by the test beside
 * this file, so rewriting the extension cannot point at a missing asset.
 */

import { tileArtSrc as svgArtSrc } from '@/lib/tileArt';
import type { Tile } from '@/models/Tile';

export function tileArtSrc(tile: Tile, format: 'svg' | 'png' = 'svg'): string {
  const svg = svgArtSrc(tile);
  if (format === 'svg') return svg;
  return svg.replace('/tiles/hk/', '/tiles/hk-png/').replace(/\.svg(\?.*)?$/, '.png');
}
