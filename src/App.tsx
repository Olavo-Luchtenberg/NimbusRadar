import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import Header from './weather/Header';
import Sidebar from './weather/Sidebar';
import MapView from './weather/MapView';
import GlobeView from './weather/GlobeView';
import {
  RAINVIEWER_JSON,
  RADAR_REFRESH_MS,
  DEFAULT_LAT,
  DEFAULT_LON,
  DEFAULT_ZOOM,
  DEFAULT_LABEL,
  RADAR_MAX_ZOOM,
  SAMPLE_ZOOM,
} from './weather/constants';
import type {
  ApiData,
  BaseLayerType,
  Favorite,
  OpenMeteoResponse,
  PointAnalysis,
  CommunityReport,
  NominatimResult,
} from './weather/types';
import {
  sampleDbzAt,
  dbzToRainRate,
  rainRateToDiameter,
  diameterToTerminalVelocity,
  clearTileCache,
  computeNowcast,
} from './weather/radar';
import { fetchWeather, nextRainFromHourly } from './weather/meteo';
import { loadFavorites, saveFavorites, loadReports, saveReports } from './weather/storage';

const REPORTS_CLICK_FIX_KEY = 'reports_click_fix_v1';

const pinIcon = L.divIcon({
  className: 'radar-div-icon',
  html: `<div class="radar-pin">
    <span class="radar-pin-ring"></span>
    <span class="radar-pin-dot"></span>
  </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const reportIcon = L.divIcon({
  className: 'radar-div-icon',
  html: '<div class="radar-report-dot"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

function App() {
  const [apiData, setApiData] = useState<ApiData | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [baseLayer, setBaseLayer] = useState<BaseLayerType>('voyager');
  const [opacity, setOpacity] = useState(0.85);
  const [showRadar, setShowRadar] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [threeD, setThreeD] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [weather, setWeather] = useState<OpenMeteoResponse | null>(null);
  const [analysis, setAnalysis] = useState<PointAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [elevation, setElevation] = useState<number | null>(null);
  const [nextRainHours, setNextRainHours] = useState<number | null>(null);
  const [nowcastText, setNowcastText] = useState('Selecione um ponto no mapa.');
  const [nowcastLoading, setNowcastLoading] = useState(false);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [markerLabel, setMarkerLabel] = useState(DEFAULT_LABEL);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationMin: number } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [markerPos, setMarkerPos] = useState<{ lat: number; lon: number } | null>(null);
  const [showZoomNote, setShowZoomNote] = useState(false);

  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const reportsLayerRef = useRef<L.LayerGroup | null>(null);
  const audioAlertTriggeredRef = useRef(false);

  useEffect(() => {
    setFavorites(loadFavorites());
    // Uma vez: remove relatos criados pelo clique no mapa (bug antigo).
    if (!localStorage.getItem(REPORTS_CLICK_FIX_KEY)) {
      saveReports([]);
      localStorage.setItem(REPORTS_CLICK_FIX_KEY, '1');
    }
    setReports(loadReports());
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadRadar = async () => {
      try {
        const res = await fetch(RAINVIEWER_JSON);
        const data = await res.json();
        if (cancelled) return;
        const host = data.host;
        const past = data.radar.past as ApiData['radar']['past'];
        const nowcast = (data.radar.nowcast ?? []) as ApiData['radar']['nowcast'];
        setApiData({ host, radar: { past, nowcast } });
        // Sempre fixa no frame mais recente (tempo atual), sem animar.
        setFrameIdx(Math.max(0, past.length - 1));
        setShowRadar(true);
      } catch {
        // ignore
      }
    };

    loadRadar();
    const id = window.setInterval(loadRadar, RADAR_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const goLive = useCallback(() => {
    if (!apiData) return;
    setFrameIdx(Math.max(0, apiData.radar.past.length - 1));
    setShowRadar(true);
  }, [apiData]);

  const refreshLocationData = useCallback(async (lat: number, lon: number) => {
    setWeather(null);
    setAnalysis(null);
    setElevation(null);
    try {
      const w = await fetchWeather(lat, lon);
      setWeather(w);
      setElevation(w.elevation ?? null);
      setNextRainHours(nextRainFromHourly(w.hourly));
    } catch {
      // ignore
    }
  }, []);

  const analyzePoint = useCallback(
    async (lat: number, lon: number) => {
      if (!apiData) return;
      setAnalysisLoading(true);
      try {
        const pastLen = apiData.radar.past.length;
        const idx = Math.min(frameIdx, pastLen - 1);
        const dbz = await sampleDbzAt(lat, lon, idx, apiData);
        const rate = dbz !== null ? dbzToRainRate(dbz) : 0;
        const diameter = rainRateToDiameter(rate);
        const velocity = diameterToTerminalVelocity(diameter);
        setAnalysis({ dbz, rate, diameter, velocity });
      } catch {
        setAnalysis({ dbz: null, rate: 0, diameter: 0, velocity: 0 });
      } finally {
        setAnalysisLoading(false);
      }
    },
    [apiData, frameIdx],
  );

  const runNowcast = useCallback(
    async (lat: number, lon: number) => {
      if (!apiData) return;
      setNowcastLoading(true);
      try {
        const txt = await computeNowcast(lat, lon, frameIdx, apiData);
        setNowcastText(txt);
      } catch {
        setNowcastText('Não foi possível analisar a tendência.');
      } finally {
        setNowcastLoading(false);
      }
    },
    [apiData, frameIdx],
  );

  // Speech alert on future frames
  useEffect(() => {
    if (!audioEnabled || !apiData || !markerPos) return;
    const pastLen = apiData.radar.past.length;
    if (frameIdx >= pastLen && !audioAlertTriggeredRef.current) {
      sampleDbzAt(markerPos.lat, markerPos.lon, frameIdx, apiData).then((dbz) => {
        if (dbz !== null && dbz > 35) {
          try {
            const u = new SpeechSynthesisUtterance(`Atenção: Chuva forte em ${markerLabel}.`);
            window.speechSynthesis.speak(u);
          } catch {
            // ignore
          }
          audioAlertTriggeredRef.current = true;
        }
      });
    }
    if (frameIdx < pastLen) audioAlertTriggeredRef.current = false;
  }, [audioEnabled, apiData, frameIdx, markerPos, markerLabel]);

  useEffect(() => {
    const layer = reportsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showReports) return;
    for (const r of reports) {
      L.marker([r.lat, r.lon], { icon: reportIcon }).addTo(layer);
    }
  }, [reports, showReports]);

  const placeMarker = useCallback(
    (lat: number, lon: number, label?: string) => {
      const map = mapRef.current;
      if (!map) return;

      const alive = markerRef.current && map.hasLayer(markerRef.current);
      if (alive) {
        markerRef.current!.setLatLng([lat, lon]);
      } else {
        if (markerRef.current) {
          try {
            markerRef.current.remove();
          } catch {
            /* marcador órfão após remount do mapa */
          }
        }
        markerRef.current = L.marker([lat, lon], {
          icon: pinIcon,
          zIndexOffset: 2000,
          interactive: false,
        }).addTo(map);
      }

      setMarkerPos({ lat, lon });
      audioAlertTriggeredRef.current = false;
      if (label) {
        setMarkerLabel(label);
      } else {
        setMarkerLabel(`${lat.toFixed(3)}, ${lon.toFixed(3)}`);
      }
      refreshLocationData(lat, lon);
      analyzePoint(lat, lon);
      runNowcast(lat, lon);
      if (!label) {
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14`)
          .then((r) => r.json())
          .then((data) => {
            const a = data.address;
            const city =
              a?.city || a?.town || a?.municipality || a?.village || a?.suburb || a?.county;
            const region = a?.['ISO3166-2-lvl4']?.split('-')[1] || a?.state_code || a?.state;
            setMarkerLabel(
              city
                ? region
                  ? `${city}, ${region}`
                  : city
                : `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
            );
          })
          .catch(() => {});
      }
    },
    [refreshLocationData, analyzePoint, runNowcast],
  );

  const handleMapReady = useCallback((map: L.Map) => {
    mapRef.current = map;
    map.on('zoomend', () => {
      const z = map.getZoom();
      setShowZoomNote(z >= RADAR_MAX_ZOOM);
      // Mantém o radar legível; só reduz um pouco no zoom alto.
      const over = Math.max(0, z - SAMPLE_ZOOM);
      setOpacity(Math.max(0.55, 0.85 - over * 0.04));
    });
    // Garante pin no mapa recém-criado (refs antigos podem estar órfãos após HMR).
    markerRef.current = null;
    placeMarker(DEFAULT_LAT, DEFAULT_LON, DEFAULT_LABEL);
  }, [placeMarker]);

  const handleMoveEnd = useCallback(() => {}, []);

  const handleSelectPoint = useCallback(
    (lat: number, lon: number) => {
      placeMarker(lat, lon);
    },
    [placeMarker],
  );

  const handleSearchSubmit = useCallback(async () => {
    if (!searchQuery.trim()) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`,
        { headers: { Accept: 'application/json' } },
      );
      const results: NominatimResult[] = await res.json();
      if (results.length) {
        const r = results[0];
        const lat = parseFloat(r.lat);
        const lon = parseFloat(r.lon);
        const label = r.display_name?.split(',').slice(0, 2).join(', ') ?? 'Local';
        mapRef.current?.flyTo([lat, lon], DEFAULT_ZOOM, { duration: 1.2 });
        placeMarker(lat, lon, label);
      }
    } catch {
      // ignore
    }
  }, [searchQuery, placeMarker]);

  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      mapRef.current?.flyTo([latitude, longitude], DEFAULT_ZOOM, { duration: 1.2 });
      placeMarker(latitude, longitude, 'Minha localização');
    });
  }, [placeMarker]);

  const handleAddFavorite = useCallback(() => {
    if (!markerPos) return;
    const fav: Favorite = { name: markerLabel, lat: markerPos.lat, lon: markerPos.lon };
    setFavorites((prev) => {
      const next = [...prev.filter((f) => f.name !== fav.name), fav];
      saveFavorites(next);
      return next;
    });
  }, [markerPos, markerLabel]);

  const handleRemoveFavorite = useCallback((i: number) => {
    setFavorites((prev) => {
      const next = prev.filter((_, idx) => idx !== i);
      saveFavorites(next);
      return next;
    });
  }, []);

  const handleGoFavorite = useCallback((f: Favorite) => {
    mapRef.current?.flyTo([f.lat, f.lon], DEFAULT_ZOOM, { duration: 1.2 });
    placeMarker(f.lat, f.lon, f.name);
    if (markerPos && (markerPos.lat !== f.lat || markerPos.lon !== f.lon)) {
      setRouteLoading(true);
      setRouteInfo(null);
      if (routeLineRef.current) { mapRef.current?.removeLayer(routeLineRef.current); routeLineRef.current = null; }
      routeLineRef.current = L.polyline(
        [[markerPos.lat, markerPos.lon], [f.lat, f.lon]],
        { color: '#d946ef', weight: 4, dashArray: '6 6' },
      ).addTo(mapRef.current!);
      mapRef.current?.fitBounds(routeLineRef.current.getBounds(), { padding: [30, 30] });
      fetch(
        `https://router.project-osrm.org/route/v1/driving/${markerPos.lon},${markerPos.lat};${f.lon},${f.lat}?overview=false`,
      )
        .then((r) => r.json())
        .then((data) => {
          if (data.routes?.[0]) {
            setRouteInfo({ distanceKm: data.routes[0].distance / 1000, durationMin: data.routes[0].duration / 60 });
          }
        })
        .catch(() => {})
        .finally(() => setRouteLoading(false));
    }
  }, [markerPos, placeMarker]);

  const handleClearRoute = useCallback(() => {
    setRouteInfo(null);
    if (routeLineRef.current) { mapRef.current?.removeLayer(routeLineRef.current); routeLineRef.current = null; }
  }, []);

  const handleRouteTo = useCallback(async (dest: string) => {
    let destLat = markerPos?.lat;
    let destLon = markerPos?.lon;
    if (dest.trim()) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(dest)}`);
        const arr: NominatimResult[] = await res.json();
        if (arr.length) {
          destLat = parseFloat(arr[0].lat);
          destLon = parseFloat(arr[0].lon);
        }
      } catch {
        return;
      }
    }
    if (destLat == null || destLon == null) return;
    let url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLon}&travelmode=driving`;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        url = `https://www.google.com/maps/dir/?api=1&origin=${pos.coords.latitude},${pos.coords.longitude}&destination=${destLat},${destLon}&travelmode=driving`;
        window.open(url, '_blank');
      }, () => window.open(url, '_blank'), { timeout: 5000 });
    } else {
      window.open(url, '_blank');
    }
  }, [markerPos]);

  const handleEventCalc = useCallback((start: number, end: number): number => {
    const probs = weather?.hourly?.precipitation_probability ?? [];
    let maxP = 0;
    for (let i = start; i <= end; i++) maxP = Math.max(maxP, probs[i] ?? 0);
    return maxP;
  }, [weather]);

  const handleReportFab = useCallback(() => {
    if (!markerPos) return;
    setReports((prev) => {
      const next = [...prev, { lat: markerPos.lat, lon: markerPos.lon, time: Date.now() }];
      saveReports(next);
      return next;
    });
  }, [markerPos]);

  const toggle3D = useCallback(() => {
    setThreeD((v) => !v);
    clearTileCache();
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 font-sans text-white">
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 pointer-events-none" />

      {threeD ? (
        <GlobeView active={threeD} marker={markerPos} />
      ) : (
        <MapView
          apiData={apiData}
          frameIdx={frameIdx}
          baseLayer={baseLayer}
          opacity={opacity}
          showRadar={showRadar}
          showReports={showReports}
          onMapReady={handleMapReady}
          onMoveEnd={handleMoveEnd}
          markerRef={markerRef}
          routeLineRef={routeLineRef}
          radarLayerRef={radarLayerRef}
          baseLayerRef={baseLayerRef}
          reportsLayerRef={reportsLayerRef}
          onSelectPoint={handleSelectPoint}
        />
      )}

      <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
        <div className="pointer-events-auto shrink-0">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={handleSearchSubmit}
            onLocate={handleLocate}
            audioEnabled={audioEnabled}
            onToggleAudio={() => setAudioEnabled((v) => !v)}
            threeD={threeD}
            onToggle3D={toggle3D}
            baseLayer={baseLayer}
            onBaseLayerChange={setBaseLayer}
            showRadar={showRadar}
            onToggleRadar={() => setShowRadar((v) => !v)}
            showReports={showReports}
            onToggleReports={() => setShowReports((v) => !v)}
            onReport={handleReportFab}
            canReport={!!markerPos && !threeD}
          />
        </div>

        <div className="relative flex-1 min-h-0">
          {showZoomNote && !threeD && (
            <div className="absolute top-2 left-3 z-10 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-amber-400/30 text-amber-300 text-[10px] font-medium pointer-events-none">
              Zoom máximo do radar
            </div>
          )}

          <div className="absolute top-2 right-3 bottom-3 z-10 w-[min(330px,calc(100vw-1.5rem))] overflow-y-auto pr-1 sidebar-scroll pointer-events-auto">
            <Sidebar
              apiData={apiData}
              frameIdx={frameIdx}
              weather={weather}
              analysis={analysis}
              analysisLoading={analysisLoading}
              elevation={elevation}
              nextRainHours={nextRainHours}
              nowcastText={nowcastText}
              nowcastLoading={nowcastLoading}
              reports={reports}
              favorites={favorites}
              markerLabel={markerLabel}
              markerPos={markerPos}
              routeInfo={routeInfo}
              routeLoading={routeLoading}
              onGoLive={goLive}
              onSeek={setFrameIdx}
              onAddFavorite={handleAddFavorite}
              onRemoveFavorite={handleRemoveFavorite}
              onGoFavorite={handleGoFavorite}
              onClearRoute={handleClearRoute}
              onRouteTo={handleRouteTo}
              onEventCalc={handleEventCalc}
            />
          </div>
        </div>
      </div>

      {/* Marker label badge */}
      <div className="absolute bottom-4 left-4 z-10">
        <div className="px-4 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/10 shadow-lg">
          <p className="text-sm font-medium text-white">{markerLabel}</p>
          {elevation !== null && <p className="text-[11px] text-slate-300">Elevação {Math.round(elevation)} m</p>}
        </div>
      </div>
    </div>
  );
}

export default App;
