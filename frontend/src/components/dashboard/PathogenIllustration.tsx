import React from 'react';

interface PathogenIllustrationProps {
  size?: 'card' | 'thumbnail';
  className?: string;
}

/**
 * Refined scientific cross-sectional illustration of an enveloped Paramyxoviridae
 * virion (inspired by Nipah virus morphology: pleomorphic lipid bilayer, matrix ring,
 * coiled ribonucleoprotein hint, and F/G surface glycoproteins).
 */
export const PathogenIllustration: React.FC<PathogenIllustrationProps> = ({
  size = 'card',
  className = '',
}) => {
  const spikeCount = size === 'thumbnail' ? 12 : 20;
  const uid = React.useId();

  const spikes = Array.from({ length: spikeCount }).map((_, i) => {
    const angle = (i / spikeCount) * Math.PI * 2;
    const isG = i % 3 === 0;
    const rBase = 34;
    const rTip = isG ? 47 : 44;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      x1: 60 + cos * rBase,
      y1: 60 + sin * rBase,
      x2: 60 + cos * rTip,
      y2: 60 + sin * rTip,
      cx: 60 + cos * (rTip + (isG ? 2.5 : 1.5)),
      cy: 60 + sin * (rTip + (isG ? 2.5 : 1.5)),
      isG,
    };
  });

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${uid}-bg`} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#17303b" />
          <stop offset="100%" stopColor="#0a161e" />
        </radialGradient>
        <radialGradient id={`${uid}-env`} cx="38%" cy="32%" r="62%">
          <stop offset="0%" stopColor="#5e9ea3" />
          <stop offset="55%" stopColor="#2c5d63" />
          <stop offset="100%" stopColor="#142d33" />
        </radialGradient>
        <radialGradient id={`${uid}-core`} cx="42%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#1d3c44" />
          <stop offset="100%" stopColor="#0e2027" />
        </radialGradient>
      </defs>

      <rect width="120" height="120" rx="8" fill={`url(#${uid}-bg)`} />

      {/* Subtle reference rings for scientific editorial depth */}
      {size === 'card' && (
        <>
          <circle cx="60" cy="60" r="53" fill="none" stroke="#347D83" strokeOpacity="0.16" strokeWidth="0.75" />
          <circle cx="60" cy="60" r="46" fill="none" stroke="#347D83" strokeOpacity="0.1" strokeWidth="0.75" strokeDasharray="2 3" />
        </>
      )}

      {/* Surface F & G glycoprotein spikes */}
      <g>
        {spikes.map((s, idx) => (
          <g key={idx}>
            <line
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke={s.isG ? '#9f5757' : '#6ca3a7'}
              strokeWidth={size === 'thumbnail' ? 2.6 : s.isG ? 2.3 : 1.9}
              strokeLinecap="round"
            />
            <circle
              cx={s.cx}
              cy={s.cy}
              r={size === 'thumbnail' ? (s.isG ? 3.5 : 2.9) : s.isG ? 3.6 : 2.8}
              fill={s.isG ? '#BC4949' : '#85b7b6'}
            />
          </g>
        ))}
      </g>

      {/* Outer lipid envelope */}
      <circle
        cx="60"
        cy="60"
        r="34"
        fill={`url(#${uid}-env)`}
        stroke="#7eb1b3"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Inner matrix layer */}
      <circle
        cx="60"
        cy="60"
        r="27"
        fill={`url(#${uid}-core)`}
        stroke="#528a90"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeDasharray={size === 'card' ? '3 2' : undefined}
      />

      {/* Subtle helical ribonucleoprotein strand inside core */}
      <path
        d="M44 58 C48 48, 56 48, 60 56 C64 64, 72 64, 76 54 M46 66 C52 72, 60 72, 65 65 C69 59, 73 61, 75 64"
        fill="none"
        stroke="#86b8b8"
        strokeOpacity="0.58"
        strokeWidth={size === 'thumbnail' ? 2.4 : 1.9}
        strokeLinecap="round"
      />
      {size === 'card' && (
        <circle cx="52" cy="52" r="2.2" fill="#a8d0cf" fillOpacity="0.45" />
      )}
    </svg>
  );
};
