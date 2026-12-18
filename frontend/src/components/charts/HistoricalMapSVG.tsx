import React from 'react';
import { OutbreakEvent } from '../../types';

interface HistoricalMapProps {
  events: OutbreakEvent[];
  selectedId: string | null;
  onSelect: (ev: OutbreakEvent) => void;
  focusIndia?: boolean;
}

/**
 * Clean, responsive vector geographical map plotting verified historical WHO/MoHFW
 * Nipah outbreak marker coordinates. Explicitly distinguishes selected markers
 * from a complete global surveillance database.
 */
export const HistoricalMapSVG: React.FC<HistoricalMapProps> = ({
  events,
  selectedId,
  onSelect,
  focusIndia = false,
}) => {
  // Bounds: Asia overview vs India focus
  const bounds = focusIndia
    ? { minLng: 67, maxLng: 96, minLat: 6, maxLat: 34 }
    : { minLng: 66, maxLng: 132, minLat: -2, maxLat: 32 };

  const W = 680;
  const H = 340;

  const project = (lat: number, lng: number): [number, number] => {
    const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * (W - 60) + 30;
    const y = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * (H - 50) + 25;
    return [x, y];
  };

  // Simplified schematic land silhouettes for geographic orientation
  const indiaPoly: [number, number][] = [
    [32, 74], [30, 78], [27, 81], [27, 88], [27, 94], [24, 93],
    [22, 88], [20, 86], [15, 80], [10, 79], [8, 77], [11, 75],
    [15, 74], [20, 72], [23, 69], [26, 70], [29, 73],
  ];

  const seAsiaPoly: [number, number][] = [
    [27, 94], [25, 98], [21, 102], [16, 106], [10, 106],
    [7, 100], [1.4, 103.8], [5, 100], [12, 98], [16, 97], [22, 93],
  ];

  const phPoly: [number, number][] = [
    [18, 120], [15, 121], [12, 124], [7, 125.5], [6, 122], [10, 122], [14, 120],
  ];

  const toPointsAttr = (coords: [number, number][]) =>
    coords.map(([lat, lng]) => project(lat, lng).join(',')).join(' ');

  const visibleEvents = focusIndia ? events.filter((e) => e.country === 'India') : events;

  return (
    <div className="w-full rounded-lg border border-line bg-[#EFF3F4] overflow-hidden relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block"
        role="img"
        aria-label={
          focusIndia
            ? 'Schematic map of India showing verified historical Nipah outbreak locations'
            : 'Schematic map of South and Southeast Asia showing selected historical Nipah outbreak events'
        }
      >
        {/* Subtle graticule */}
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={`gx-${t}`}
            x1={W * t}
            y1={0}
            x2={W * t}
            y2={H}
            stroke="#D5DFE2"
            strokeDasharray="3 4"
            strokeWidth={1}
          />
        ))}
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={`gy-${t}`}
            x1={0}
            y1={H * t}
            x2={W}
            y2={H * t}
            stroke="#D5DFE2"
            strokeDasharray="3 4"
            strokeWidth={1}
          />
        ))}

        {/* Simplified schematic landmasses */}
        <polygon points={toPointsAttr(indiaPoly)} fill="#FFFFFF" stroke="#BCCAD0" strokeWidth={1.5} />
        {!focusIndia && (
          <>
            <polygon points={toPointsAttr(seAsiaPoly)} fill="#FFFFFF" stroke="#BCCAD0" strokeWidth={1.2} />
            <polygon points={toPointsAttr(phPoly)} fill="#FFFFFF" stroke="#BCCAD0" strokeWidth={1.2} />
          </>
        )}

        {/* Regional labels */}
        <text
          x={project(22, 78)[0]}
          y={project(22, 78)[1]}
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          fill="#7D8E97"
          textAnchor="middle"
        >
          INDIA
        </text>
        {!focusIndia && (
          <>
            <text x={project(4, 102)[0]} y={project(4, 102)[1]} fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#7D8E97">
              MALAYSIA / SG
            </text>
            <text x={project(13, 121.5)[0]} y={project(13, 121.5)[1]} fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#7D8E97">
              PHILIPPINES
            </text>
          </>
        )}

        {/* Outbreak Event Markers */}
        {visibleEvents.map((ev, idx) => {
          const [cx, cy] = project(ev.lat, ev.lng);
          // Tiny deterministic jitter so stacked Kerala clusters remain individually clickable
          const jx = ev.country === 'India' && ev.region.includes('Kerala') ? (idx % 3 - 1) * 7 : 0;
          const jy = ev.country === 'India' && ev.region.includes('Kerala') ? ((Math.floor(idx / 3) % 2) - 0.5) * 8 : 0;
          const isSelected = selectedId === ev.id;
          const r = ev.cases === null ? 7 : Math.max(5.5, Math.min(15, 4 + Math.sqrt(ev.cases) * 0.65));

          return (
            <g
              key={ev.id}
              transform={`translate(${cx + jx}, ${cy + jy})`}
              onClick={() => onSelect(ev)}
              className="cursor-pointer focus:outline-none"
              role="button"
              tabIndex={0}
              aria-label={`${ev.country} ${ev.region} ${ev.year}: ${ev.casesLabel}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(ev);
                }
              }}
            >
              {isSelected && (
                <circle r={r + 6} fill="#BC4949" fillOpacity={0.18} stroke="#BC4949" strokeWidth={1.5} />
              )}
              <circle
                r={r}
                fill={isSelected ? '#BC4949' : '#086B68'}
                fillOpacity={0.86}
                stroke="#FFFFFF"
                strokeWidth={1.8}
              />
              {isSelected && (
                <text
                  y={-r - 9}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#15242C"
                  textAnchor="middle"
                >
                  {ev.year} {ev.country === 'India' ? ev.region.split(' ')[0] : ev.country}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="px-3.5 py-2 border-t border-line bg-surface flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-muted">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent" />
            Selected published event
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-clinical" />
            Active selection
          </span>
        </div>
        <span>Schematic coordinates · Not a complete global database</span>
      </div>
    </div>
  );
};
