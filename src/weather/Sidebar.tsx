import { useState } from 'react';
import {
  Cloud,
  CloudRain,
  CloudLightning,
  CloudDrizzle,
  CloudFog,
  CloudSnow,
  CloudSun,
  CloudRainWind,
  Sun,
  Droplets,
  Thermometer,
  Wind,
  Gauge,
  MapPin,
  Navigation,
  AlertTriangle,
  Radio,
  Route,
  Star,
  Trash2,
  Plus,
  CalendarDays,
  Activity,
  ShieldCheck,
  TrendingUp,
  ExternalLink,
  Crosshair,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Favorite, OpenMeteoResponse, PointAnalysis, CommunityReport, ApiData } from './types';
import { weatherInfo } from './meteo';
import { formatFrameTime, getFramesList } from './radar';
import { EVENT_HOURS } from './constants';

function iconFor(name: string): LucideIcon {
  switch (name) {
    case 'sun': return Sun;
    case 'cloud-sun': return CloudSun;
    case 'cloud': return Cloud;
    case 'cloud-fog': return CloudFog;
    case 'cloud-drizzle': return CloudDrizzle;
    case 'cloud-rain': return CloudRain;
    case 'cloud-rain-wind': return CloudRainWind;
    case 'cloud-snow': return CloudSnow;
    case 'cloud-lightning': return CloudLightning;
    default: return Cloud;
  }
}

interface Props {
  apiData: ApiData | null;
  frameIdx: number;
  weather: OpenMeteoResponse | null;
  analysis: PointAnalysis | null;
  analysisLoading: boolean;
  elevation: number | null;
  nextRainHours: number | null;
  nowcastText: string;
  nowcastLoading: boolean;
  reports: CommunityReport[];
  favorites: Favorite[];
  markerLabel: string;
  markerPos: { lat: number; lon: number } | null;
  routeInfo: { distanceKm: number; durationMin: number } | null;
  routeLoading: boolean;
  onGoLive: () => void;
  onSeek: (idx: number) => void;
  onAddFavorite: () => void;
  onRemoveFavorite: (i: number) => void;
  onGoFavorite: (f: Favorite) => void;
  onClearRoute: () => void;
  onRouteTo: (dest: string) => void;
  onEventCalc: (start: number, end: number) => number;
}

function Panel({ title, icon: Icon, tag, children }: { title: string; icon: LucideIcon; tag?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-950/85 backdrop-blur-md border border-white/10 shadow-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">{title}</h3>
        </div>
        {tag}
      </div>
      {children}
    </div>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone: 'live' | 'est' | 'purple' }) {
  const cls = tone === 'live' ? 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10'
    : tone === 'est' ? 'text-amber-300 border-amber-400/30 bg-amber-400/10'
    : 'text-fuchsia-300 border-fuchsia-400/30 bg-fuchsia-400/10';
  return <span className={`text-[9px] uppercase tracking-wide font-bold px-1.5 py-0.5 rounded border ${cls}`}>{children}</span>;
}

export default function Sidebar(p: Props) {
  const frames = getFramesList(p.apiData);
  const pastCount = p.apiData?.radar.past.length ?? 0;
  const liveIdx = Math.max(0, pastCount - 1);
  const isLive = pastCount > 0 && p.frameIdx === liveIdx;
  const isNowcast = p.frameIdx >= pastCount;
  const w = p.weather;
  const cur = w?.current;
  const daily = w?.daily;
  const wi = cur ? weatherInfo(cur.weather_code) : null;
  const [eventStart, setEventStart] = useState(12);
  const [eventEnd, setEventEnd] = useState(16);
  const [eventResult, setEventResult] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {/* Radar timeline */}
      <Panel
        title="Linha do tempo"
        icon={Radio}
        tag={isNowcast ? <Tag tone="est">Previsão</Tag> : isLive ? <Tag tone="live">Ao vivo</Tag> : <Tag tone="est">Histórico</Tag>}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Horário exibido</p>
            <p className={`text-lg font-semibold tabular-nums ${isNowcast ? 'text-amber-300' : 'text-cyan-300'}`}>
              {frames.length ? formatFrameTime(frames[p.frameIdx]?.time ?? 0) : '--:--'}
            </p>
          </div>
          {!isLive && (
            <button
              onClick={p.onGoLive}
              className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-full text-[11px] font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors"
              aria-label="Voltar ao horário atual"
              title="Voltar ao horário atual"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Atual
            </button>
          )}
        </div>

        <div className="mb-2">
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={p.frameIdx}
            onChange={(e) => p.onSeek(Number(e.target.value))}
            className="w-full accent-cyan-400 h-1.5"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>{frames.length ? formatFrameTime(frames[0].time) : '--:--'}</span>
            <span>{frames.length ? formatFrameTime(frames[frames.length - 1].time) : '--:--'}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {frames.map((f, i) => {
            const isFuture = i >= pastCount;
            const isCurrentLive = i === liveIdx;
            return (
              <button
                key={i}
                onClick={() => p.onSeek(i)}
                className={`px-2 py-1 rounded-md text-[10px] font-medium transition-all ${
                  i === p.frameIdx
                    ? 'bg-cyan-400 text-slate-950'
                    : isFuture
                    ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                    : isCurrentLive
                    ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50'
                }`}
              >
                {formatFrameTime(f.time)}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Selected location + favorites */}
      <Panel title="Local selecionado" icon={MapPin}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-sm text-white truncate">{p.markerLabel}</span>
          </div>
          <button
            onClick={p.onAddFavorite}
            className="flex items-center gap-1 text-[11px] font-semibold text-cyan-300 bg-cyan-400/10 border border-cyan-400/30 px-2 py-1 rounded-md hover:bg-cyan-400/20 transition-colors"
          >
            <Star className="w-3 h-3" /> Salvar
          </button>
        </div>
        {p.markerPos && (
          <a
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.markerPos.lat},${p.markerPos.lon}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 mt-1 py-1.5 rounded-lg bg-cyan-400/10 text-cyan-300 text-[11px] font-semibold border border-cyan-400/20 hover:bg-cyan-400/20 transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> Ver no Google Street View
          </a>
        )}
      </Panel>

      {/* Current weather */}
      <Panel title="Condições climáticas" icon={Cloud} tag={<Tag tone="est">Hoje</Tag>}>
        {cur && wi ? (
          <div className="flex items-center gap-4">
            {(() => { const Icon = iconFor(wi.icon); return <Icon className="w-12 h-12 text-cyan-300" />; })()}
            <div className="flex-1">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-light text-white">{Math.round(cur.temperature_2m)}°</span>
                <span className="text-sm text-slate-300">{wi.label}</span>
              </div>
              <div className="flex gap-3 mt-1 text-xs text-slate-300">
                <span className="flex items-center gap-1"><Droplets className="w-3 h-3" />{cur.relative_humidity_2m}%</span>
                {daily && <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" />{Math.round(daily.temperature_2m_max[0])}°/{Math.round(daily.temperature_2m_min[0])}°</span>}
              </div>
              {daily && <p className="mt-1 text-xs text-cyan-200 font-semibold">Prob. chuva: {daily.precipitation_probability_max[0]}%</p>}
            </div>
          </div>
        ) : <p className="text-sm text-slate-300">Carregando…</p>}
      </Panel>

      {/* Point analysis */}
      <Panel title="Análise do ponto" icon={Activity}>
        {p.analysisLoading ? <p className="text-sm text-slate-300">Analisando…</p>
          : p.analysis ? (
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Intensidade (dBZ)" value={p.analysis.dbz !== null ? `${p.analysis.dbz} dBZ` : 'Sem eco'} icon={Gauge} />
              <Stat label="Taxa (mm/h)" value={`${p.analysis.rate.toFixed(1)} mm/h`} icon={CloudRain} />
            </div>
          ) : <p className="text-sm text-slate-300">Toque no mapa para analisar.</p>}
      </Panel>

      {/* Microphysics */}
      <Panel title="Microfísica da precipitação" icon={Droplets} tag={<Tag tone="est">Marshall-Palmer</Tag>}>
        {p.analysis && p.analysis.dbz !== null && p.analysis.dbz >= 15 ? (
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Diâmetro mediano" value={`${p.analysis.diameter.toFixed(2)} mm`} icon={Droplets} />
            <Stat label="Veloc. terminal" value={`${p.analysis.velocity.toFixed(1)} m/s`} icon={Wind} />
          </div>
        ) : <p className="text-sm text-slate-200">Sem precipitação significativa.</p>}
        <p className="mt-2 text-[10px] text-slate-400 leading-relaxed">Modelagem empírica baseada em refletividade (Z-R).</p>
      </Panel>

      {/* Flood risk */}
      <Panel title="Análise de alagamento" icon={ShieldCheck} tag={<Tag tone="purple">IA Relevo</Tag>}>
        {(() => {
          const elev = p.elevation ?? 20;
          const dbz = p.analysis?.dbz ?? 0;
          const high = dbz > 40 && elev < 30;
          return (
            <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${high ? 'bg-red-500/15 border-red-500/40 text-red-200' : 'bg-slate-800/70 border-white/10 text-slate-200'}`}>
              <AlertTriangle className={`w-4 h-4 shrink-0 ${high ? 'text-red-400' : 'text-emerald-400'}`} />
              <span>{high ? `Alerta de alagamento! Cota baixa (${Math.round(elev)}m) sob forte precipitação.` : `Cota de elevação: ${Math.round(elev)} metros. Sem alertas críticos.`}</span>
            </div>
          );
        })()}
      </Panel>

      {/* Nowcast */}
      <Panel title="Nowcast (tendência)" icon={TrendingUp}>
        {p.nowcastLoading ? <p className="text-sm text-slate-300">Analisando tendência…</p>
          : <p className="text-xs text-slate-200 leading-relaxed">{p.nowcastText}</p>}
      </Panel>

      {/* Forecast */}
      {daily && (
        <Panel title="Previsão 3 dias" icon={CalendarDays}>
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((d) => {
              const info = weatherInfo(daily.weather_code[d]);
              const Icon = iconFor(info.icon);
              const date = new Date(); date.setDate(date.getDate() + d);
              return (
                <div key={d} className="flex items-center gap-3 text-sm">
                  <span className="w-10 text-slate-300 text-xs">{d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : date.toLocaleDateString('pt-BR', { weekday: 'short' })}</span>
                  <Icon className="w-5 h-5 text-cyan-300" />
                  <span className="flex-1 text-slate-200 text-xs">{info.label}</span>
                  <span className="text-white text-xs">{Math.round(daily.temperature_2m_max[d])}°/{Math.round(daily.temperature_2m_min[d])}°</span>
                  <span className="text-cyan-200 text-xs flex items-center gap-0.5"><Droplets className="w-3 h-3" />{daily.precipitation_probability_max[d]}%</span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* Event window */}
      <Panel title="Janela para eventos" icon={CalendarDays} tag={<span className="text-[9px] uppercase tracking-wide text-slate-400">Planejamento</span>}>
        <p className="text-[10px] text-slate-300 mb-1.5">Selecione o intervalo de horário:</p>
        <div className="flex gap-1.5">
          <select value={eventStart} onChange={(e) => setEventStart(Number(e.target.value))} className="flex-1 bg-slate-800/60 border border-white/5 rounded-md px-2 py-1.5 text-[11px] text-white outline-none">
            {EVENT_HOURS.slice(0, -1).map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
          <select value={eventEnd} onChange={(e) => setEventEnd(Number(e.target.value))} className="flex-1 bg-slate-800/60 border border-white/5 rounded-md px-2 py-1.5 text-[11px] text-white outline-none">
            {EVENT_HOURS.slice(1).map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
          <button onClick={() => setEventResult(p.onEventCalc(eventStart, eventEnd))} className="px-3 py-1.5 rounded-md bg-cyan-500 text-slate-900 text-[11px] font-semibold hover:bg-cyan-400 transition-colors">Calcular</button>
        </div>
        {eventResult !== null && (
          <div className={`mt-2 text-center text-xs font-semibold py-1.5 rounded-md ${eventResult < 30 ? 'text-emerald-300 bg-emerald-400/10' : 'text-red-300 bg-red-400/10'}`}>
            {eventResult < 30 ? `Baixo risco (${eventResult}%)` : `Risco alto (${eventResult}%)`}
          </div>
        )}
      </Panel>

      {/* Route */}
      <Panel title="Roteirizador anti-chuva" icon={Route}>
        <div className="flex flex-col gap-1.5">
          <input
            type="text"
            placeholder="Destino (ex: Campinas, SP)"
            className="bg-slate-800/60 border border-white/5 rounded-md px-2.5 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-cyan-400/50"
            onKeyDown={(e) => { if (e.key === 'Enter') p.onRouteTo((e.target as HTMLInputElement).value); }}
          />
          <button onClick={() => { const inp = document.querySelector<HTMLInputElement>('input[placeholder^="Destino"]'); p.onRouteTo(inp?.value ?? ''); }} className="flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-slate-800/60 border border-white/5 text-xs text-slate-200 hover:bg-slate-700/60 transition-colors">
            <Route className="w-3.5 h-3.5" /> Traçar rota no Google Maps
          </button>
          {p.routeLoading ? <p className="text-xs text-slate-300">Calculando…</p>
            : p.routeInfo ? (
              <div className="flex items-center justify-between mt-1">
                <div>
                  <p className="text-sm text-white">{p.routeInfo.distanceKm.toFixed(1)} km</p>
                  <p className="text-[10px] text-slate-300 flex items-center gap-1"><Navigation className="w-3 h-3" />{Math.round(p.routeInfo.durationMin)} min</p>
                </div>
                <button onClick={p.onClearRoute} className="text-slate-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
              </div>
            ) : null}
        </div>
      </Panel>

      {/* Favorites */}
      <Panel title="Favoritos" icon={Star}>
        <div className="flex flex-col gap-1.5">
          {p.favorites.length === 0 && <p className="text-sm text-slate-300">Nenhum favorito ainda.</p>}
          {p.favorites.map((f, i) => (
            <div key={i} className="flex items-center gap-2 group">
              <button onClick={() => p.onGoFavorite(f)} className="flex items-center gap-2 flex-1 text-left text-sm text-slate-200 hover:text-cyan-300 transition-colors truncate">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{f.name}</span>
              </button>
              <button onClick={() => p.onRemoveFavorite(i)} className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button onClick={p.onAddFavorite} className="mt-1 flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Adicionar local atual
          </button>
        </div>
      </Panel>
    </div>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="rounded-xl bg-slate-800/60 p-3">
      <div className="flex items-center gap-1.5 text-slate-300 text-[10px] uppercase tracking-wide mb-1">
        <Icon className="w-3 h-3" /> {label}
      </div>
      <p className="text-sm font-medium text-white">{value}</p>
    </div>
  );
}
