export const neutralCoverColor = '#737373';
const cache = new Map<string, Promise<string>>();

/** Favor the cover's colored regions over black borders and neutral highlights. */
export function coverColorFromPixels(pixels: ArrayLike<number>): string {
  const groups = new Map<number, { weight: number; red: number; green: number; blue: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const light = .2126 * r + .7152 * g + .0722 * b;
    if (pixels[i + 3] < 128 || light < 12 || low > 220) continue;
    const saturation = high ? (high - low) / high : 0;
    const weight = (.15 + saturation * 1.85) * Math.sqrt(light / 255);
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const group = groups.get(key) ?? { weight: 0, red: 0, green: 0, blue: 0 };
    group.weight += weight;
    group.red += r * weight; group.green += g * weight; group.blue += b * weight;
    groups.set(key, group);
  }
  const dominant = [...groups.values()].sort((a, b) => b.weight - a.weight)[0];
  if (!dominant) return neutralCoverColor;
  const channels = [dominant.red, dominant.green, dominant.blue].map(value => value / dominant.weight);
  const peak = Math.max(...channels);
  const scale = Math.max(145, Math.min(180, peak)) / peak;
  return '#' + channels.map(value => Math.round(value * scale).toString(16).padStart(2, '0')).join('');
}

/** One tiny canvas read per cover; unavailable/CORS-blocked images stay neutral. */
export function loadCoverColor(source: string): Promise<string> {
  if (!source) return Promise.resolve(neutralCoverColor);
  const existing = cache.get(source);
  if (existing) return existing;
  const result = (async () => {
    try {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return neutralCoverColor;
      context.drawImage(image, 0, 0, 48, 48);
      return coverColorFromPixels(context.getImageData(0, 0, 48, 48).data);
    } catch { return neutralCoverColor; }
  })();
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  cache.set(source, result);
  return result;
}
