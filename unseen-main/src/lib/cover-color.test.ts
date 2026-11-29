import { afterEach, expect, it, vi } from 'vitest';
import { coverColorFromPixels, loadCoverColor, neutralCoverColor } from './cover-color';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const pixels = (...colors: number[][]) => new Uint8ClampedArray(colors.flat());

it('finds a cover color without letting black borders or white highlights dominate', () => {
  const color = coverColorFromPixels(pixels(
    ...Array.from({ length: 80 }, () => [0, 0, 0, 255]),
    ...Array.from({ length: 30 }, () => [250, 250, 250, 255]),
    ...Array.from({ length: 20 }, () => [160, 30, 20, 255]),
  ));
  expect(color).toBe('#a01e14');
  expect(coverColorFromPixels(pixels([20, 50, 160, 255]))).toBe('#1432a0');
});

it('keeps monochrome artwork neutral instead of introducing a warm tint', () => {
  const color = coverColorFromPixels(pixels([80, 80, 80, 255], [85, 85, 85, 255]));
  expect(color.slice(1, 3)).toBe(color.slice(3, 5));
  expect(color.slice(3, 5)).toBe(color.slice(5, 7));
});

it('uses neutral lighting when the image has no visible usable pixels', () => {
  expect(coverColorFromPixels(pixels([190, 10, 10, 0], [0, 0, 0, 255], [255, 255, 255, 255]))).toBe(neutralCoverColor);
});

it('caches artwork reads and handles an inaccessible image without failing the player', async () => {
  const decode = vi.fn().mockRejectedValue(new Error('Image unavailable'));
  vi.stubGlobal('Image', class { crossOrigin = ''; src = ''; decode = decode; });
  const first = loadCoverColor('/test-unavailable-cover.webp');
  expect(loadCoverColor('/test-unavailable-cover.webp')).toBe(first);
  await expect(first).resolves.toBe(neutralCoverColor);
  expect(decode).toHaveBeenCalledTimes(1);
});
