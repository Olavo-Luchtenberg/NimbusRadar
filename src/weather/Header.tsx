import { Search, LocateFixed, Volume2, VolumeX, Globe, Map, Layers, Radar, Users, CloudRain } from 'lucide-react';
import type { BaseLayerType } from './types';

interface Props {
  searchQuery: string;
  onSearchChange: (v: string) => void;
  onSearchSubmit: () => void;
  onLocate: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  threeD: boolean;
  onToggle3D: () => void;
  baseLayer: BaseLayerType;
  onBaseLayerChange: (b: BaseLayerType) => void;
  showRadar: boolean;
  onToggleRadar: () => void;
  showReports: boolean;
  onToggleReports: () => void;
  onReport: () => void;
  canReport: boolean;
}

const BASE_LABELS: Record<BaseLayerType, string> = {
  voyager: 'Mapa',
  dark: 'Escuro',
  sat: 'Satélite',
};

export default function Header(p: Props) {
  return (
    <header className="relative z-20 px-3 pt-3 pb-1 sm:px-4">
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap rounded-2xl bg-slate-950/95 border border-white/15 shadow-xl shadow-black/40 px-3 py-2 backdrop-blur-md">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0 pr-1 sm:pr-2 border-r border-white/10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/30">
            <Radar className="w-5 h-5 text-white" strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
              NimbusRadar
            </h1>
            <p className="text-[11px] text-cyan-200/90 font-medium">Monitor de chuvas</p>
          </div>
        </div>

        {/* Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            p.onSearchSubmit();
          }}
          className="flex-1 min-w-[140px] max-w-md relative"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
          <input
            value={p.searchQuery}
            onChange={(e) => p.onSearchChange(e.target.value)}
            placeholder="Buscar cidade ou endereço…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-800 border border-white/15 text-sm text-white placeholder-slate-300 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition-all"
          />
        </form>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <IconButton onClick={p.onLocate} title="Minha localização" active={false} label="GPS">
            <LocateFixed className="w-4 h-4" strokeWidth={2.25} />
          </IconButton>
          <IconButton onClick={p.onToggleAudio} title="Alertas sonoros" active={p.audioEnabled} label="Áudio">
            {p.audioEnabled ? <Volume2 className="w-4 h-4" strokeWidth={2.25} /> : <VolumeX className="w-4 h-4" strokeWidth={2.25} />}
          </IconButton>
          <IconButton onClick={p.onToggle3D} title="Modo 3D" active={p.threeD} label="3D">
            {p.threeD ? <Globe className="w-4 h-4" strokeWidth={2.25} /> : <Map className="w-4 h-4" strokeWidth={2.25} />}
          </IconButton>
          <IconButton onClick={p.onToggleRadar} title="Camada de radar" active={p.showRadar} label="Radar">
            <Radar className="w-4 h-4" strokeWidth={2.25} />
          </IconButton>
          <IconButton onClick={p.onToggleReports} title="Relatos da comunidade" active={p.showReports} label="Relatos">
            <Users className="w-4 h-4" strokeWidth={2.25} />
          </IconButton>

          <button
            onClick={p.onReport}
            disabled={!p.canReport}
            title="Reportar chuva neste local"
            aria-label="Reportar chuva neste local"
            className={`h-9 px-3 flex items-center justify-center gap-1.5 rounded-xl text-[11px] font-semibold transition-all ${
              p.canReport
                ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white shadow-md shadow-fuchsia-500/30 border border-fuchsia-400/50'
                : 'bg-slate-800 border border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            <CloudRain className="w-4 h-4" strokeWidth={2.25} />
            Reportar
          </button>

          {/* Base layer switcher */}
          <div className="flex items-center rounded-xl bg-slate-800 border border-white/15 p-0.5">
            <Layers className="w-3.5 h-3.5 text-slate-300 mx-1.5 shrink-0" />
            {(Object.keys(BASE_LABELS) as BaseLayerType[]).map((b) => (
              <button
                key={b}
                onClick={() => p.onBaseLayerChange(b)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  p.baseLayer === b
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                {BASE_LABELS[b]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

function IconButton({
  children,
  onClick,
  title,
  active,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  active: boolean;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`min-w-9 h-9 px-2 flex items-center justify-center gap-1.5 rounded-xl border transition-all ${
        active
          ? 'bg-cyan-400 border-cyan-300 text-slate-950 shadow-md shadow-cyan-500/25'
          : 'bg-slate-800 border-white/15 text-white hover:bg-slate-700 hover:border-white/25'
      }`}
    >
      {children}
      <span className="hidden md:inline text-[10px] font-semibold tracking-wide">{label}</span>
    </button>
  );
}
