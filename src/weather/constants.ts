export const RAINVIEWER_JSON = 'https://api.rainviewer.com/public/weather-maps.json';

export const COLOR_ANCHORS: [number, number, number, number, number][] = [
  [-10, 0x63, 0x61, 0x59, 0x14],
  [-5, 0x72, 0x6e, 0x61, 0x2e],
  [0, 0x82, 0x7b, 0x69, 0x49],
  [5, 0x92, 0x88, 0x71, 0x64],
  [10, 0xce, 0xc0, 0x87, 0x96],
  [15, 0x88, 0xdd, 0xee, 0xff],
  [20, 0x00, 0xa3, 0xe0, 0xff],
  [25, 0x00, 0x77, 0xaa, 0xff],
  [30, 0x00, 0x55, 0x88, 0xff],
  [35, 0xff, 0xee, 0x00, 0xff],
  [40, 0xff, 0xaa, 0x00, 0xff],
  [45, 0xff, 0x44, 0x00, 0xff],
  [50, 0xc1, 0x00, 0x00, 0xff],
  [55, 0xff, 0xaa, 0xff, 0xff],
  [60, 0xff, 0x77, 0xff, 0xff],
];

/** Zoom nativo máximo dos tiles do RainViewer (acima disso o Leaflet amplia). */
export const SAMPLE_ZOOM = 7;
/** Aviso de zoom / limite útil de detalhe do radar na UI. */
export const RADAR_MAX_ZOOM = 10;
/** Limite do mapa base (rua/satélite). */
export const MAP_MAX_ZOOM = 16;
export const MAP_MIN_ZOOM = 4;
export const NOWCAST_FRAMES = 6;
/** Atualiza os frames do RainViewer e volta ao horário atual. */
export const RADAR_REFRESH_MS = 10 * 60 * 1000;
export const REPORT_TTL_MS = 3600_000;
export const DEFAULT_LAT = -26.9078;
export const DEFAULT_LON = -48.6619;
export const DEFAULT_ZOOM = 9;
export const DEFAULT_LABEL = 'Itajaí, SC';

export const EVENT_HOURS = [12, 14, 16, 18, 20] as const;

export const FAVORITES_KEY = 'radar_favs';
export const REPORTS_KEY = 'community_reports';
