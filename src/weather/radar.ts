import { COLOR_ANCHORS, SAMPLE_ZOOM, NOWCAST_FRAMES } from './constants';
import type { ApiData, Frame } from './types';

export function nearestDbzFromColor(r: number, g: number, b: number, a: number): number | null {
  if (a < 12) return null;
  let best: number | null = null;
  let bestDist = Infinity;
  for (const [dbz, ar, ag, ab, aa] of COLOR_ANCHORS) {
    const d = (r - ar) ** 2 + (g - ag) ** 2 + (b - ab) ** 2 + 0.5 * (a - aa) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = dbz;
    }
  }
  return best;
}

export function getFramesList(apiData: ApiData | null): Frame[] {
  if (!apiData) return [];
  return [...apiData.radar.past, ...(apiData.radar.nowcast ?? [])];
}

export function dbzToRainRate(dbz: number): number {
  const Z = Math.pow(10, dbz / 10);
  return Math.pow(Z / 200, 1 / 1.6);
}

export function rainRateToDiameter(R: number): number {
  if (R <= 0.01) return 0;
  const lambda = 4.1 * Math.pow(R, -0.21);
  return 3.67 / lambda;
}

export function diameterToTerminalVelocity(D: number): number {
  if (D <= 0) return 0;
  return 9.65 - 10.3 * Math.exp(-0.6 * D);
}

export function isFutureFrame(apiData: ApiData, frameIndex: number): boolean {
  return frameIndex >= apiData.radar.past.length;
}

export function formatFrameTime(time: number): string {
  return new Date(time * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const tileCache = new Map<string, Promise<HTMLCanvasElement | null>>();

export async function sampleDbzAt(
  lat: number,
  lon: number,
  frameIdx: number,
  apiData: ApiData,
): Promise<number | null> {
  const z = SAMPLE_ZOOM;
  const xf = ((lon + 180) / 360) * Math.pow(2, z);
  const rLat = (lat * Math.PI) / 180;
  const yf = ((1 - Math.log(Math.tan(rLat) + 1 / Math.cos(rLat)) / Math.PI) / 2) * Math.pow(2, z);
  const x = Math.floor(xf);
  const y = Math.floor(yf);

  const key = `${frameIdx}_${z}_${x}_${y}`;
  let p = tileCache.get(key);
  if (!p) {
    p = new Promise<HTMLCanvasElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        c.getContext('2d')!.drawImage(img, 0, 0);
        resolve(c);
      };
      img.onerror = () => resolve(null);
      const frames = getFramesList(apiData);
      const f = frames[frameIdx];
      if (!f) {
        resolve(null);
        return;
      }
      img.src = `${apiData.host}${f.path}/256/${z}/${x}/${y}/2/1_1.png`;
    });
    tileCache.set(key, p);
  }
  const canvas = await p;
  if (!canvas) return null;
  const px = Math.min(255, Math.max(0, Math.floor((xf - x) * 256)));
  const py = Math.min(255, Math.max(0, Math.floor((yf - y) * 256)));
  const d = canvas.getContext('2d')!.getImageData(px, py, 1, 1).data;
  return nearestDbzFromColor(d[0], d[1], d[2], d[3]);
}

export async function computeNowcast(
  lat: number,
  lon: number,
  frameIdx: number,
  apiData: ApiData,
): Promise<string> {
  const pastLen = apiData.radar.past.length;
  const lastPastIdx = Math.min(frameIdx, pastLen - 1);
  const n = Math.min(NOWCAST_FRAMES, lastPastIdx + 1);
  const startIdx = lastPastIdx - n + 1;
  const samples: number[] = [];
  for (let i = startIdx; i <= lastPastIdx; i++) {
    const d = await sampleDbzAt(lat, lon, i, apiData);
    samples.push(d === null ? -99 : d);
  }
  const nowDbz = samples[samples.length - 1];
  const raining = nowDbz >= 15;
  const xs = samples.map((_, i) => i);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = samples.reduce((a, b) => a + b, 0) / samples.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (samples[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  if (raining) {
    if (slope <= -0.6) {
      const framesToStop = Math.min(12, Math.max(1, (nowDbz - 15) / -slope));
      return `Precipitação detectada. Tendência de enfraquecimento — estabilização em ~${Math.round(framesToStop * 10)} min.`;
    }
    return `Precipitação intensa detectada, sem sinal de trégua recente.`;
  }
  if (slope >= 0.6) {
    const framesToStart = Math.min(12, Math.max(1, (15 - nowDbz) / slope));
    return `Sem chuva no momento. Chuvas se aproximando — início em ~${Math.round(framesToStart * 10)} min.`;
  }
  return `Tempo estável sem tendência de aproximação de frentes nas últimas horas.`;
}

export function clearTileCache() {
  tileCache.clear();
}
