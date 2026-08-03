import type * as L from 'leaflet';

export interface ApiData {
  host: string;
  radar: {
    past: Frame[];
    nowcast?: Frame[];
  };
  satellite?: {
    infrared: Frame[];
  };
}

export interface Frame {
  time: number;
  path: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Favorite {
  name: string;
  lat: number;
  lon: number;
}

export interface CommunityReport {
  lat: number;
  lon: number;
  time: number;
}

export interface HourlyWeather {
  precipitation_probability: number[];
}

export interface OpenMeteoResponse {
  current?: {
    temperature_2m: number;
    weather_code: number;
    relative_humidity_2m: number;
  };
  daily?: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    weather_code: number[];
  };
  hourly?: {
    precipitation_probability: number[];
  };
  elevation?: number;
}

export interface NominatimResult {
  lat: string;
  lon: string;
  display_name?: string;
  address?: {
    city?: string;
    town?: string;
    municipality?: string;
    village?: string;
    suburb?: string;
  };
}

export type BaseLayerType = 'voyager' | 'dark' | 'sat';

export interface ThreeState {
  renderer: any;
  scene: any;
  camera: any;
  globe: any;
  globeGroup: any;
  radarGlobe: any;
  atmosphere: any;
  pin: any;
  rotX: number;
  rotY: number;
  dist: number;
  dragging: { x: number; y: number; rx: number; ry: number } | null;
  autoRotate: boolean;
  raf: number;
}

export interface PointAnalysis {
  dbz: number | null;
  rate: number;
  diameter: number;
  velocity: number;
}

export type MarkerRef = L.Marker | null;
export type RouteLineRef = L.Polyline | null;
export type RadarLayerRef = L.TileLayer | null;
export type BaseLayerRef = L.TileLayer | null;
