import { FAVORITES_KEY, REPORTS_KEY, REPORT_TTL_MS } from './constants';
import type { Favorite, CommunityReport } from './types';

export function loadFavorites(): Favorite[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(list: Favorite[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
}

export function loadReports(): CommunityReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    const list: CommunityReport[] = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    return list.filter((r) => now - r.time < REPORT_TTL_MS);
  } catch {
    return [];
  }
}

export function saveReports(list: CommunityReport[]) {
  localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
}
