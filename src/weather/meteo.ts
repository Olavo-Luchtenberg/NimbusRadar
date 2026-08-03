import type { HourlyWeather } from './types';

export const WEATHER_CODES: Record<number, { label: string; icon: string }> = {
  0: { label: 'Céu limpo', icon: 'sun' },
  1: { label: 'Predomínio de sol', icon: 'sun' },
  2: { label: 'Parcialmente nublado', icon: 'cloud-sun' },
  3: { label: 'Nublado', icon: 'cloud' },
  45: { label: 'Névoa', icon: 'cloud-fog' },
  48: { label: 'Névoa com geada', icon: 'cloud-fog' },
  51: { label: 'Garoa leve', icon: 'cloud-drizzle' },
  53: { label: 'Garoa moderada', icon: 'cloud-drizzle' },
  55: { label: 'Garoa intensa', icon: 'cloud-drizzle' },
  61: { label: 'Chuva fraca', icon: 'cloud-rain' },
  63: { label: 'Chuva moderada', icon: 'cloud-rain' },
  65: { label: 'Chuva forte', icon: 'cloud-rain-wind' },
  71: { label: 'Neve fraca', icon: 'cloud-snow' },
  73: { label: 'Neve moderada', icon: 'cloud-snow' },
  75: { label: 'Neve intensa', icon: 'cloud-snow' },
  80: { label: 'Pancadas de chuva', icon: 'cloud-rain' },
  81: { label: 'Pancadas moderadas', icon: 'cloud-rain' },
  82: { label: 'Pancadas violentas', icon: 'cloud-rain-wind' },
  95: { label: 'Tempestade', icon: 'cloud-lightning' },
  96: { label: 'Tempestade com granizo', icon: 'cloud-lightning' },
  99: { label: 'Tempestade severa', icon: 'cloud-lightning' },
};

export function weatherInfo(code: number): { label: string; icon: string } {
  return WEATHER_CODES[code] ?? { label: '—', icon: 'cloud' };
}

export async function fetchWeather(lat: number, lon: number) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code` +
    `&hourly=precipitation_probability` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&timezone=auto&forecast_days=3`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather');
  return res.json();
}

export function nextRainFromHourly(hourly?: HourlyWeather): number | null {
  if (!hourly?.precipitation_probability) return null;
  const arr = hourly.precipitation_probability;
  const now = new Date();
  const nowHour = now.getHours();
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] >= 50) {
      const diff = i - nowHour;
      return diff < 0 ? null : diff;
    }
  }
  return null;
}
