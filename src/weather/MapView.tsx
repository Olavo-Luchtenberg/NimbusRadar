import { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  SAMPLE_ZOOM,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  DEFAULT_LAT,
  DEFAULT_LON,
  DEFAULT_ZOOM,
} from './constants';
import type { ApiData, BaseLayerType } from './types';

interface Props {
  apiData: ApiData | null;
  frameIdx: number;
  baseLayer: BaseLayerType;
  opacity: number;
  showRadar: boolean;
  showReports: boolean;
  onMapReady: (map: L.Map) => void;
  onMoveEnd: (lat: number, lon: number) => void;
  markerRef: React.MutableRefObject<L.Marker | null>;
  routeLineRef: React.MutableRefObject<L.Polyline | null>;
  radarLayerRef: React.MutableRefObject<L.TileLayer | null>;
  baseLayerRef: React.MutableRefObject<L.TileLayer | null>;
  reportsLayerRef: React.MutableRefObject<L.LayerGroup | null>;
  onSelectPoint: (lat: number, lon: number) => void;
}

const BASE_LAYERS: Record<BaseLayerType, { url: string; max: number; attribution: string }> = {
  voyager: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    max: MAP_MAX_ZOOM,
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    max: MAP_MAX_ZOOM,
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  sat: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    max: MAP_MAX_ZOOM,
    attribution: '&copy; Esri',
  },
};

const RADAR_OPTS: L.TileLayerOptions = {
  maxZoom: MAP_MAX_ZOOM,
  maxNativeZoom: SAMPLE_ZOOM,
  tileSize: 256,
  crossOrigin: true,
  className: 'pixelated-layer',
  zIndex: 200,
  updateWhenZooming: false,
  keepBuffer: 4,
};

function radarTileUrl(apiData: ApiData, frameIdx: number): string | null {
  const frames = [...apiData.radar.past, ...(apiData.radar.nowcast ?? [])];
  const f = frames[frameIdx];
  if (!f) return null;
  return `${apiData.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`;
}

export default function MapView({
  apiData,
  frameIdx,
  baseLayer,
  opacity,
  showRadar,
  onMapReady,
  onMoveEnd,
  markerRef,
  routeLineRef,
  radarLayerRef,
  baseLayerRef,
  reportsLayerRef,
  onSelectPoint,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pendingRadarRef = useRef<L.TileLayer | null>(null);
  const opacityRef = useRef(opacity);
  const onSelectPointRef = useRef(onSelectPoint);
  const onMapReadyRef = useRef(onMapReady);
  const onMoveEndRef = useRef(onMoveEnd);
  opacityRef.current = opacity;
  onSelectPointRef.current = onSelectPoint;
  onMapReadyRef.current = onMapReady;
  onMoveEndRef.current = onMoveEnd;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    // StrictMode remonta o efeito; limpa resíduos do Leaflet no container.
    el.innerHTML = '';

    const map = L.map(el, {
      center: [DEFAULT_LAT, DEFAULT_LON],
      zoom: DEFAULT_ZOOM,
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapRef.current = map;
    onMapReadyRef.current(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      onMoveEndRef.current(c.lat, c.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onSelectPointRef.current(e.latlng.lat, e.latlng.lng);
    });

    reportsLayerRef.current = L.layerGroup().addTo(map);

    requestAnimationFrame(() => {
      map.invalidateSize();
    });

    return () => {
      markerRef.current = null;
      radarLayerRef.current = null;
      pendingRadarRef.current = null;
      baseLayerRef.current = null;
      reportsLayerRef.current = null;
      routeLineRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) map.removeLayer(baseLayerRef.current);
    const cfg = BASE_LAYERS[baseLayer];
    baseLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: cfg.max,
      attribution: cfg.attribution,
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [baseLayer, baseLayerRef]);

  // Radar: mantém frame atual visível até o próximo carregar (sem piscar).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const clearPending = () => {
      if (pendingRadarRef.current) {
        map.removeLayer(pendingRadarRef.current);
        pendingRadarRef.current = null;
      }
    };

    if (!showRadar || !apiData) {
      clearPending();
      if (radarLayerRef.current) {
        map.removeLayer(radarLayerRef.current);
        radarLayerRef.current = null;
      }
      return;
    }

    const url = radarTileUrl(apiData, frameIdx);
    if (!url) return;

    const current = radarLayerRef.current;
    if (!current || !map.hasLayer(current)) {
      clearPending();
      radarLayerRef.current = L.tileLayer(url, {
        ...RADAR_OPTS,
        opacity: opacityRef.current,
      }).addTo(map);
      return;
    }

    // Mesmo frame / mesma URL — nada a fazer.
    // (Leaflet não expõe a URL atual de forma estável; sempre pré-carrega o próximo.)
    clearPending();
    const next = L.tileLayer(url, {
      ...RADAR_OPTS,
      opacity: 0,
    }).addTo(map);
    pendingRadarRef.current = next;

    const promote = () => {
      if (pendingRadarRef.current !== next) return;
      next.setOpacity(opacityRef.current);
      if (radarLayerRef.current && radarLayerRef.current !== next) {
        map.removeLayer(radarLayerRef.current);
      }
      radarLayerRef.current = next;
      pendingRadarRef.current = null;
    };

    next.on('load', promote);
    // Fallback se o evento load não disparar (tiles em cache).
    const t = window.setTimeout(promote, 400);
    return () => {
      window.clearTimeout(t);
      next.off('load', promote);
    };
  }, [apiData, frameIdx, showRadar, radarLayerRef]);

  useEffect(() => {
    radarLayerRef.current?.setOpacity(opacity);
    pendingRadarRef.current?.setOpacity(0);
  }, [opacity, radarLayerRef]);

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
}
