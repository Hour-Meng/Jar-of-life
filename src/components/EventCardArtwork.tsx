import { memo, useId } from 'react';
import type { SeasonAtmosphere } from '../types/jar';

interface EventCardArtworkProps {
  atmosphere: SeasonAtmosphere;
}

/**
 * Hand-crafted Almanac plate illustrations for each of the 17 worldwide events.
 * Uses each event's authentic sky, horizon, and particle palette with unique SVG
 * gradient IDs so all 17 plates coexist safely in the DOM.
 */
export const EventCardArtwork = memo(function EventCardArtwork({
  atmosphere,
}: EventCardArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const { id, scene } = atmosphere;
  const skyGradId = `${uid}-sky`;
  const glowGradId = `${uid}-glow`;
  const accentGradId = `${uid}-acc`;

  return (
    <svg
      className="season-tile__svg"
      viewBox="0 0 240 88"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scene.skyTop} />
          <stop offset="100%" stopColor={scene.skyBottom} />
        </linearGradient>
        <radialGradient id={glowGradId} cx="50%" cy="85%" r="65%">
          <stop offset="0%" stopColor={scene.horizonGlow} stopOpacity="0.55" />
          <stop offset="100%" stopColor={scene.horizonGlow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={accentGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={scene.keyLight} />
          <stop offset="100%" stopColor={scene.rimLight} />
        </linearGradient>
      </defs>

      <rect width="240" height="88" fill={`url(#${skyGradId})`} />
      <rect width="240" height="88" fill={`url(#${glowGradId})`} />

      {renderEventScene(id, scene, accentGradId)}
    </svg>
  );
});

function renderEventScene(
  id: string,
  scene: SeasonAtmosphere['scene'],
  accentGradId: string,
) {
  switch (id) {
    case 'event-new-year-day':
      return (
        <g>
          {/* Sunrise arc & light rays breaking over clean dawn horizon */}
          <circle cx="164" cy="68" r="28" fill={scene.horizonGlow} opacity="0.28" />
          <circle cx="164" cy="68" r="16" fill={`url(#${accentGradId})`} />
          <g stroke={scene.keyLight} strokeWidth="0.9" strokeLinecap="round" opacity="0.45">
            <line x1="164" y1="45" x2="164" y2="28" />
            <line x1="146" y1="50" x2="134" y2="38" />
            <line x1="182" y1="50" x2="194" y2="38" />
            <line x1="138" y1="62" x2="122" y2="58" />
            <line x1="190" y1="62" x2="206" y2="58" />
          </g>
          {/* Distant horizon hills */}
          <path d="M 0 70 Q 65 62 126 68 Q 186 63 240 69 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {/* Clean glass jar with first dawn reflection & tilted cork */}
          <g transform="translate(36, 33)">
            <rect
              x="2"
              y="10"
              width="22"
              height="30"
              rx="5"
              fill={scene.skyBottom}
              fillOpacity="0.6"
              stroke={scene.keyLight}
              strokeWidth="1.3"
            />
            <rect x="6" y="6" width="14" height="4" rx="1.5" fill="none" stroke={scene.rimLight} strokeWidth="1.2" />
            <rect x="7" y="1" width="12" height="5" rx="1.5" fill={scene.rimLight} transform="rotate(-14 13 4)" />
            <line x1="6" y1="15" x2="6" y2="34" stroke={scene.keyLight} strokeWidth="1" opacity="0.6" strokeLinecap="round" />
            <rect x="7" y="29" width="12" height="5" rx="1" fill={scene.particleColor} opacity="0.85" transform="rotate(-4 13 31)" />
          </g>
          {/* Dawn confetti diamonds */}
          <g fill={scene.particleColor}>
            <polygon points="88,22 91,26 88,30 85,26" opacity="0.85" />
            <polygon points="116,16 118,19 116,22 114,19" opacity="0.7" />
            <polygon points="212,24 215,28 212,32 209,28" opacity="0.85" />
          </g>
          <circle cx="102" cy="36" r="1.3" fill={scene.particleSecondary} opacity="0.8" />
          <circle cx="204" cy="42" r="1.1" fill={scene.particleSecondary} opacity="0.7" />
        </g>
      );

    case 'event-lunar-new-year':
      return (
        <g>
          {/* Stylized festival cloud scrolls */}
          <path
            d="M 18 22 Q 26 16 34 22 Q 42 18 48 24"
            fill="none"
            stroke={scene.rimLight}
            strokeWidth="1.1"
            opacity="0.35"
            strokeLinecap="round"
          />
          <path
            d="M 118 18 Q 127 12 135 18 Q 142 14 149 20"
            fill="none"
            stroke={scene.rimLight}
            strokeWidth="1.1"
            opacity="0.32"
            strokeLinecap="round"
          />
          {/* Upturned eaves left & right */}
          <path d="M 0 18 Q 40 20 68 8 L 70 12 Q 42 25 0 24 Z" fill={scene.floorTint} stroke={scene.rimLight} strokeWidth="0.7" />
          <path d="M 240 14 Q 198 16 168 4 L 166 8 Q 196 22 240 20 Z" fill={scene.floorTint} stroke={scene.rimLight} strokeWidth="0.7" />
          {/* Three glowing ribbed silk lanterns */}
          {[
            { x: 42, y: 38, rx: 11, ry: 13, cordTop: 19 },
            { x: 186, y: 34, rx: 12, ry: 14, cordTop: 11 },
            { x: 215, y: 46, rx: 9, ry: 11, cordTop: 17 },
          ].map((l, idx) => (
            <g key={idx}>
              <line x1={l.x} y1={l.cordTop} x2={l.x} y2={l.y - l.ry} stroke={scene.rimLight} strokeWidth="1" />
              <ellipse cx={l.x} cy={l.y} rx={l.rx + 4} ry={l.ry + 4} fill={scene.particleColor} opacity="0.2" />
              <ellipse cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} fill={scene.particleColor} stroke={scene.rimLight} strokeWidth="0.9" />
              <ellipse cx={l.x} cy={l.y} rx={l.rx * 0.55} ry={l.ry} fill="none" stroke={scene.skyTop} strokeWidth="0.7" opacity="0.45" />
              <rect x={l.x - 4} y={l.y - l.ry - 2} width="8" height="3" rx="0.8" fill={scene.rimLight} />
              <rect x={l.x - 4} y={l.y + l.ry - 1} width="8" height="3" rx="0.8" fill={scene.rimLight} />
              <line x1={l.x} y1={l.y + l.ry + 2} x2={l.x} y2={l.y + l.ry + 11} stroke={scene.particleSecondary} strokeWidth="1.4" strokeLinecap="round" />
            </g>
          ))}
          {/* Courtyard silhouette & gold ingot detail */}
          <path d="M 0 74 L 240 74 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          <path d="M 108 74 L 112 66 Q 120 70 128 66 L 132 74 Z" fill={scene.rimLight} />
          <circle cx="88" cy="54" r="1.2" fill={scene.particleSecondary} opacity="0.85" />
          <circle cx="148" cy="48" r="1.4" fill={scene.particleSecondary} opacity="0.75" />
        </g>
      );

    case 'event-valentine':
      return (
        <g>
          {/* Warm architectural arch & rose-ochre daylight glow */}
          <path d="M 16 88 L 16 42 A 44 36 0 0 1 104 42 L 104 88 Z" fill={scene.keyLight} opacity="0.35" />
          {/* Tilted wax-sealed letter envelope resting bottom-left */}
          <g transform="translate(26, 42) rotate(-6)">
            <rect x="0" y="0" width="54" height="33" rx="2.5" fill={scene.keyLight} stroke={scene.rimLight} strokeWidth="1.2" />
            <path d="M 0 0 L 27 19 L 54 0" fill="none" stroke={scene.rimLight} strokeWidth="1.1" />
            <circle cx="27" cy="19" r="5.5" fill={scene.particleColor} stroke={scene.floorTint} strokeWidth="0.6" />
            <circle cx="27" cy="19" r="2.7" fill="none" stroke={scene.keyLight} strokeWidth="0.7" opacity="0.85" />
          </g>
          {/* Botanical rose branch with sculpted petals & leaves */}
          <path d="M 240 50 Q 204 40 166 56 Q 146 66 124 73" fill="none" stroke="#5f3b38" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 186 48 Q 194 60 202 58 Q 198 48 186 48 Z" fill="#6b7e62" />
          <path d="M 152 62 Q 142 53 136 59 Q 144 66 152 62 Z" fill="#6b7e62" />
          {[
            { cx: 170, cy: 40, s: 1 },
            { cx: 204, cy: 31, s: 0.78 },
          ].map((r, idx) => (
            <g key={idx} transform={`translate(${r.cx}, ${r.cy}) scale(${r.s})`}>
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy="-5.5"
                  rx="4.2"
                  ry="5.5"
                  fill={scene.particleSecondary}
                  stroke={scene.particleColor}
                  strokeWidth="0.6"
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r="4.8" fill={scene.particleColor} />
              <path d="M -2 -0.5 Q 0 -3 2 -0.5 Q 0 2 -2 -0.5" fill="none" stroke={scene.keyLight} strokeWidth="0.8" />
            </g>
          ))}
          {/* Drifting petals */}
          <path d="M 118 22 Q 123 18 125 23 Q 120 26 118 22 Z" fill={scene.particleColor} opacity="0.78" />
          <path d="M 142 35 Q 147 32 148 37 Q 143 39 142 35 Z" fill={scene.particleSecondary} opacity="0.9" />
          <path d="M 98 30 Q 103 27 104 32 Q 99 34 98 30 Z" fill={scene.particleColor} opacity="0.7" />
        </g>
      );

    case 'event-holi':
      return (
        <g>
          {/* Scalloped Mughal jharokha arch silhouettes at upper corners */}
          <path d="M 0 0 L 66 0 C 50 10 38 14 26 28 C 16 38 8 46 0 54 Z" fill="#5e3d4c" opacity="0.2" />
          <path d="M 240 0 L 174 0 C 190 10 202 14 214 28 C 224 38 232 46 240 54 Z" fill="#5e3d4c" opacity="0.2" />
          {/* Organic sweeping gulal pigment ribbons & clouds */}
          <path d="M 24 72 C 42 34 86 24 114 48 C 128 60 94 74 52 74 Z" fill={scene.particleColor} opacity="0.38" />
          <path d="M 96 74 C 118 26 168 20 206 54 C 216 64 176 74 128 74 Z" fill={scene.particleSecondary} opacity="0.42" />
          <path d="M 64 74 C 86 42 132 36 162 62 C 170 70 132 74 88 74 Z" fill="#46827c" opacity="0.24" />
          {/* Crisp sunlit pigment bursts & motes */}
          <g>
            <circle cx="56" cy="34" r="2.6" fill={scene.particleColor} opacity="0.9" />
            <circle cx="84" cy="22" r="2" fill={scene.particleSecondary} opacity="0.92" />
            <circle cx="108" cy="30" r="2.8" fill={scene.particleColor} opacity="0.85" />
            <circle cx="134" cy="19" r="2.1" fill="#46827c" opacity="0.82" />
            <circle cx="158" cy="28" r="2.6" fill={scene.particleSecondary} opacity="0.92" />
            <circle cx="182" cy="40" r="2.2" fill={scene.particleColor} opacity="0.88" />
            <circle cx="42" cy="48" r="1.8" fill={scene.particleSecondary} opacity="0.85" />
            <circle cx="196" cy="26" r="1.6" fill={scene.particleColor} opacity="0.78" />
          </g>
          {/* Brass pigment thali bowls on sunlit sandstone terrace */}
          <path d="M 0 74 L 240 74 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {[76, 120, 164].map((bx, i) => {
            const moundColors = [scene.particleColor, scene.particleSecondary, '#46827c'];
            return (
              <g key={bx}>
                <path d={`M ${bx - 12} 74 Q ${bx} 61 ${bx + 12} 74 Z`} fill={moundColors[i]} />
                <path d={`M ${bx - 13} 74 L ${bx + 13} 74 L ${bx + 10} 80 L ${bx - 10} 80 Z`} fill="#8b653c" />
              </g>
            );
          })}
        </g>
      );

    case 'event-hanami':
      return (
        <g>
          {/* Distant Mount Fuji & spring mist */}
          <path d="M 122 80 L 168 48 L 180 48 L 228 80 Z" fill={scene.fillLight} opacity="0.75" />
          <path d="M 160 54 L 168 48 L 180 48 L 189 54 L 182 56 L 175 53 L 168 56 Z" fill="#fff9fa" opacity="0.9" />
          <path d="M 0 76 Q 80 70 156 76 Q 204 72 240 77 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {/* Sweeping dark sakura bough from top-left */}
          <path d="M -4 26 Q 46 36 86 22 Q 114 14 146 22" fill="none" stroke="#4d3538" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 52 30 Q 72 44 98 46" fill="none" stroke="#4d3538" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M 94 20 Q 108 10 124 8" fill="none" stroke="#4d3538" strokeWidth="1.5" strokeLinecap="round" />
          {/* 5-petal cherry blossom clusters */}
          {[
            { cx: 34, cy: 26, s: 1.05 },
            { cx: 66, cy: 20, s: 0.9 },
            { cx: 92, cy: 32, s: 1.1 },
            { cx: 122, cy: 14, s: 0.95 },
            { cx: 146, cy: 23, s: 0.85 },
            { cx: 98, cy: 46, s: 0.85 },
          ].map((b, idx) => (
            <g key={idx} transform={`translate(${b.cx}, ${b.cy}) scale(${b.s})`}>
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy="-4.5"
                  rx="2.8"
                  ry="4.2"
                  fill={idx % 2 === 0 ? '#fbe9ed' : scene.particleColor}
                  stroke={scene.rimLight}
                  strokeWidth="0.45"
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r="1.8" fill={scene.rimLight} />
            </g>
          ))}
          {/* Drifting cherry petals */}
          <ellipse cx="176" cy="24" rx="2.8" ry="1.4" fill={scene.particleColor} transform="rotate(28 176 24)" />
          <ellipse cx="204" cy="38" rx="2.5" ry="1.3" fill={scene.particleSecondary} transform="rotate(-18 204 38)" />
          <ellipse cx="136" cy="56" rx="2.6" ry="1.3" fill={scene.particleColor} transform="rotate(14 136 56)" />
          <ellipse cx="64" cy="60" rx="2.4" ry="1.2" fill={scene.particleSecondary} transform="rotate(-26 64 60)" />
        </g>
      );

    case 'event-eid-fitr':
      return (
        <g>
          {/* True crescent moon + evening star at upper right */}
          <g transform="translate(182, 26)">
            <path
              d="M 4 -12 A 13 13 0 1 0 12 10 A 10.5 10.5 0 1 1 4 -12 Z"
              fill={scene.keyLight}
            />
            <polygon
              points="-12,-4 -10.5,-1 -7.5,0 -10.5,1 -12,4 -13.5,1 -16.5,0 -13.5,-1"
              fill={scene.particleColor}
            />
          </g>
          {/* Hanging pierced-brass fanoos lantern on left */}
          <g transform="translate(46, 0)">
            <line x1="0" y1="0" x2="0" y2="17" stroke={scene.rimLight} strokeWidth="1.1" />
            <circle cx="0" cy="36" r="16" fill={scene.particleColor} opacity="0.16" />
            <path d="M 0 16 L 8 24 L -8 24 Z" fill={scene.rimLight} />
            <rect x="-8" y="24" width="16" height="19" fill={scene.keyLight} fillOpacity="0.88" stroke={scene.rimLight} strokeWidth="1.3" />
            <path d="M -3 43 L -3 29 Q 0 25 3 29 L 3 43" fill="none" stroke={scene.skyTop} strokeWidth="1" />
            <path d="M -10 43 L 10 43 L 6 48 L -6 48 Z" fill={scene.rimLight} />
          </g>
          {/* Distant mosque dome & crescent-topped minaret silhouette */}
          <path d="M 0 74 L 116 74 Q 134 52 152 74 L 180 74 L 180 42 L 184 32 L 188 42 L 188 74 L 240 74 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          <path d="M 134 59 L 134 52" stroke={scene.rimLight} strokeWidth="1" />
          <circle cx="134" cy="50" r="1.6" fill={scene.rimLight} />
          {/* Starlight */}
          <circle cx="102" cy="18" r="1.1" fill={scene.particleSecondary} opacity="0.85" />
          <circle cx="132" cy="30" r="0.9" fill={scene.particleColor} opacity="0.75" />
          <circle cx="218" cy="40" r="1" fill={scene.particleSecondary} opacity="0.7" />
        </g>
      );

    case 'event-earth-day':
      return (
        <g>
          {/* Layered rolling botanical meadow hills */}
          <path d="M 0 58 Q 72 42 148 56 Q 198 64 240 52 L 240 88 L 0 88 Z" fill={scene.fillLight} opacity="0.65" />
          <path d="M 0 68 Q 62 58 132 66 Q 192 73 240 62 L 240 88 L 0 88 Z" fill={scene.particleColor} opacity="0.78" />
          <path d="M 0 76 Q 90 70 175 77 Q 214 80 240 74 L 240 88 L 0 88 Z" fill={scene.rimLight} />
          {/* Lush layered botanical canopy & young sapling on left */}
          <g transform="translate(52, 70)">
            <path d="M 0 0 Q 2 -24 0 -42" fill="none" stroke="#35583a" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M 0 -14 Q -16 -18 -20 -28 Q -6 -26 0 -14 Z" fill="#46734a" />
            <path d="M 0 -22 Q 16 -26 20 -36 Q 6 -34 0 -22 Z" fill="#588a5b" />
            <path d="M 0 -30 Q -14 -36 -15 -46 Q -3 -42 0 -30 Z" fill="#588a5b" />
            <path d="M 0 -40 Q -9 -51 0 -57 Q 9 -51 0 -40 Z" fill="#75a373" />
          </g>
          {/* Arching fern frond from left corner */}
          <g transform="translate(8, 74) rotate(14)">
            <path d="M 0 0 Q 8 -22 18 -36" fill="none" stroke="#35583a" strokeWidth="1.4" strokeLinecap="round" />
            <ellipse cx="6" cy="-16" rx="5.5" ry="2" fill="#46734a" transform="rotate(-24 6 -16)" />
            <ellipse cx="11" cy="-24" rx="5" ry="1.8" fill="#588a5b" transform="rotate(-20 11 -24)" />
            <ellipse cx="14" cy="-14" rx="5.2" ry="1.9" fill="#588a5b" transform="rotate(30 14 -14)" />
          </g>
          {/* Wildflower stems & morning dew motes on right */}
          <g stroke="#3c6240" strokeWidth="1.15" fill="none">
            <path d="M 176 72 Q 172 56 168 42" />
            <path d="M 194 73 Q 198 56 202 45" />
            <path d="M 212 73 Q 214 62 217 52" />
          </g>
          {[
            { cx: 168, cy: 41, r: 3.6 },
            { cx: 202, cy: 44, r: 3 },
            { cx: 217, cy: 51, r: 2.5 },
          ].map((fl, i) => (
            <g key={i}>
              <circle cx={fl.cx} cy={fl.cy} r={fl.r} fill="#fff9e3" stroke={scene.rimLight} strokeWidth="0.7" />
              <circle cx={fl.cx} cy={fl.cy} r={fl.r * 0.42} fill="#d99a32" />
            </g>
          ))}
          {/* Floating sunlit pollen motes */}
          <circle cx="114" cy="26" r="1.6" fill={scene.keyLight} opacity="0.9" />
          <circle cx="136" cy="38" r="1.3" fill={scene.particleSecondary} opacity="0.9" />
          <circle cx="96" cy="40" r="1.2" fill={scene.keyLight} opacity="0.85" />
        </g>
      );

    case 'event-solstice-summer':
      return (
        <g>
          {/* Radiant golden solstice sun & concentric astronomical rings */}
          <circle cx="120" cy="44" r="34" fill="none" stroke={scene.rimLight} strokeWidth="0.7" strokeDasharray="2 4" opacity="0.55" />
          <circle cx="120" cy="44" r="24" fill="none" stroke={scene.rimLight} strokeWidth="0.6" opacity="0.35" />
          <circle cx="120" cy="44" r="20" fill={scene.horizonGlow} opacity="0.36" />
          <circle cx="120" cy="44" r="13" fill={`url(#${accentGradId})`} />
          <g stroke={scene.rimLight} strokeWidth="1" strokeLinecap="round" opacity="0.65">
            <line x1="120" y1="18" x2="120" y2="26" />
            <line x1="94" y1="44" x2="102" y2="44" />
            <line x1="138" y1="44" x2="146" y2="44" />
            <line x1="101" y1="25" x2="107" y2="31" />
            <line x1="139" y1="25" x2="133" y2="31" />
          </g>
          {/* Warm summer meadow hills */}
          <path d="M 0 64 Q 76 54 148 64 Q 198 70 240 60 L 240 88 L 0 88 Z" fill={scene.fillLight} opacity="0.78" />
          <path d="M 0 72 Q 86 64 176 74 Q 214 78 240 70 L 240 88 L 0 88 Z" fill={scene.rimLight} opacity="0.88" />
          {/* Golden wheat ears & swaying meadow grasses */}
          {[
            { bx: 28, topX: 38, topY: 46 },
            { bx: 42, topX: 51, topY: 52 },
            { bx: 204, topX: 194, topY: 48 },
            { bx: 216, topX: 207, topY: 54 },
          ].map((w, idx) => (
            <g key={idx}>
              <path d={`M ${w.bx} 86 Q ${(w.bx + w.topX) / 2} 66 ${w.topX} ${w.topY}`} fill="none" stroke="#7d4f1c" strokeWidth="1.15" strokeLinecap="round" />
              <ellipse cx={w.topX} cy={w.topY} rx="2" ry="4.5" fill="#8f5a20" transform={`rotate(${idx < 2 ? 16 : -16} ${w.topX} ${w.topY})`} />
            </g>
          ))}
        </g>
      );

    case 'event-tanabata':
      return (
        <g>
          {/* Diagonal Amanogawa (Milky Way) star river */}
          <path d="M -10 82 L 220 0 L 250 18 L 20 88 Z" fill={scene.horizonGlow} opacity="0.18" />
          <g fill={scene.particleColor}>
            <circle cx="32" cy="70" r="1.1" opacity="0.85" />
            <circle cx="56" cy="58" r="1.4" opacity="0.9" />
            <circle cx="78" cy="52" r="0.9" opacity="0.75" />
            <circle cx="96" cy="40" r="1.5" opacity="0.95" />
            <circle cx="118" cy="34" r="1" opacity="0.8" />
            <circle cx="136" cy="22" r="1.6" fill={scene.particleSecondary} opacity="0.95" />
            <circle cx="156" cy="18" r="1.1" opacity="0.85" />
          </g>
          {/* Arching bamboo stalk & pointed leaves from right */}
          <path d="M 244 70 Q 198 30 140 20" fill="none" stroke="#5372b0" strokeWidth="2.2" strokeLinecap="round" />
          <g fill="#42619e">
            <ellipse cx="152" cy="17" rx="7" ry="1.8" transform="rotate(-24 152 17)" />
            <ellipse cx="164" cy="24" rx="8" ry="1.9" transform="rotate(18 164 24)" />
            <ellipse cx="192" cy="30" rx="8" ry="1.9" transform="rotate(-28 192 30)" />
            <ellipse cx="212" cy="40" rx="7.5" ry="1.8" transform="rotate(24 212 40)" />
          </g>
          {/* Three colorful tanzaku wish-paper strips */}
          {[
            { x: 158, y: 24, w: 7, h: 19, rot: -4, color: scene.rimLight },
            { x: 184, y: 34, w: 7, h: 20, rot: 5, color: scene.particleSecondary },
            { x: 208, y: 46, w: 6.5, h: 17, rot: -3, color: scene.keyLight },
          ].map((t, idx) => (
            <g key={idx} transform={`translate(${t.x}, ${t.y}) rotate(${t.rot})`}>
              <line x1="3.5" y1="-5" x2="3.5" y2="0" stroke={scene.keyLight} strokeWidth="0.7" />
              <rect x="0" y="0" width={t.w} height={t.h} rx="0.8" fill={t.color} />
              <circle cx="3.5" cy="2.2" r="0.8" fill={scene.skyTop} />
            </g>
          ))}
        </g>
      );

    case 'event-mid-autumn':
      return (
        <g>
          {/* Large luminous harvest moon low over tranquil lake */}
          <circle cx="144" cy="38" r="24" fill={scene.horizonGlow} opacity="0.22" />
          <circle cx="144" cy="38" r="17" fill={scene.keyLight} />
          {/* Lake surface & moon reflection */}
          <rect x="0" y="60" width="240" height="28" fill={scene.floorTint} />
          <g stroke={scene.rimLight} strokeWidth="1.2" strokeLinecap="round" opacity="0.75">
            <line x1="132" y1="65" x2="156" y2="65" />
            <line x1="136" y1="70" x2="152" y2="70" />
            <line x1="139" y1="75" x2="149" y2="75" />
            <line x1="141" y1="80" x2="147" y2="80" />
          </g>
          {/* Osmanthus / willow bough sweeping from top-left */}
          <path d="M 0 16 Q 36 26 68 18" fill="none" stroke="#111320" strokeWidth="2.2" strokeLinecap="round" />
          <g fill="#111320">
            <ellipse cx="26" cy="24" rx="4.5" ry="1.6" transform="rotate(28 26 24)" />
            <ellipse cx="44" cy="26" rx="5" ry="1.7" transform="rotate(-18 44 26)" />
            <ellipse cx="62" cy="20" rx="4.5" ry="1.5" transform="rotate(22 62 20)" />
          </g>
          {/* Floating warm paper sky lantern rising on right */}
          <g transform="translate(202, 26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill={scene.particleColor} opacity="0.25" />
            <path d="M -6 -6 Q 0 -10 6 -6 L 5 6 L -5 6 Z" fill={scene.particleColor} stroke={scene.keyLight} strokeWidth="0.7" />
            <circle cx="0" cy="5" r="2" fill={scene.keyLight} />
          </g>
        </g>
      );

    case 'event-halloween':
      return (
        <g>
          {/* Moon & flying bats */}
          <path d="M 60 14 A 11 11 0 1 0 68 33 A 9 9 0 1 1 60 14 Z" fill={scene.keyLight} opacity="0.92" />
          <path d="M 92 20 Q 95 16 98 19 Q 101 16 104 20 Q 100 19 98 21 Q 96 19 92 20 Z" fill="#0d0910" />
          <path d="M 114 28 Q 116 25 118 27 Q 120 25 122 28 Q 119 27 118 29 Q 117 27 114 28 Z" fill="#0d0910" />
          {/* Gnarled leafless oak silhouette on left hill */}
          <path d="M 0 70 Q 52 58 106 68 Q 172 78 240 66 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          <path
            d="M 34 68 L 36 38 L 22 24 M 36 44 L 50 28 M 36 38 L 32 20"
            fill="none"
            stroke="#0e0a12"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Carved glowing jack-o'-lantern on right */}
          <g transform="translate(178, 56)">
            <ellipse cx="0" cy="6" rx="20" ry="13" fill={scene.horizonGlow} opacity="0.26" />
            <path d="M -2 -10 Q 0 -17 4 -15" fill="none" stroke="#455632" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="-6" cy="2" rx="8" ry="11" fill="#c9541b" />
            <ellipse cx="6" cy="2" rx="8" ry="11" fill="#c9541b" />
            <ellipse cx="0" cy="2" rx="8.5" ry="11.5" fill={scene.rimLight} />
            {/* Carved eyes & grin */}
            <polygon points="-6,-2 -3,-2 -4.5,-5" fill="#ffe28a" />
            <polygon points="3,-2 6,-2 4.5,-5" fill="#ffe28a" />
            <path d="M -6 3 Q 0 8 6 3 L 4 5 L 2 4 L 0 6 L -2 4 L -4 5 Z" fill="#ffe28a" />
          </g>
          {/* Floating embers */}
          <circle cx="144" cy="40" r="1.4" fill={scene.particleColor} />
          <circle cx="158" cy="26" r="1.1" fill={scene.particleSecondary} />
          <circle cx="212" cy="36" r="1.2" fill={scene.particleColor} />
        </g>
      );

    case 'event-dia-muertos':
      return (
        <g>
          {/* Scalloped papel picado banner strung across top */}
          <path d="M 0 6 Q 120 14 240 6" fill="none" stroke={scene.keyLight} strokeWidth="0.7" opacity="0.55" />
          {[
            { x: 16, y: 8, c: '#d94d7a' },
            { x: 48, y: 10, c: scene.particleColor },
            { x: 80, y: 11, c: '#48a196' },
            { x: 112, y: 12, c: scene.particleSecondary },
            { x: 144, y: 11, c: '#d94d7a' },
            { x: 176, y: 10, c: scene.particleColor },
            { x: 208, y: 8, c: '#48a196' },
          ].map((flag, i) => (
            <path
              key={i}
              d={`M ${flag.x} ${flag.y} L ${flag.x + 22} ${flag.y} L ${flag.x + 22} ${flag.y + 14} L ${flag.x + 16.5} ${flag.y + 11} L ${flag.x + 11} ${flag.y + 15} L ${flag.x + 5.5} ${flag.y + 11} L ${flag.x} ${flag.y + 14} Z`}
              fill={flag.c}
              opacity="0.88"
            />
          ))}
          {/* Velvet altar step & vigil candles */}
          <path d="M 0 70 L 240 70 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {[62, 120, 178].map((cx, i) => {
            const h = i === 1 ? 22 : 16;
            const yTop = 70 - h;
            return (
              <g key={cx}>
                <rect x={cx - 4} y={yTop} width="8" height={h} rx="1" fill="#f5efe1" />
                <ellipse cx={cx} cy={yTop - 5} rx="6" ry="7" fill={scene.particleSecondary} opacity="0.22" />
                <path d={`M ${cx} ${yTop - 9} Q ${cx + 3.5} ${yTop - 3} ${cx} ${yTop - 1} Q ${cx - 3.5} ${yTop - 3} ${cx} ${yTop - 9} Z`} fill={scene.particleSecondary} />
              </g>
            );
          })}
          {/* Layered ruffled cempasúchil marigold blossoms */}
          {[
            { cx: 88, cy: 65, r: 8.5 },
            { cx: 152, cy: 65, r: 8.5 },
            { cx: 36, cy: 67, r: 7 },
            { cx: 204, cy: 67, r: 7 },
          ].map((m, idx) => (
            <g key={idx} transform={`translate(${m.cx}, ${m.cy})`}>
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy={-m.r * 0.55}
                  rx={m.r * 0.35}
                  ry={m.r * 0.52}
                  fill={scene.particleColor}
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r={m.r * 0.52} fill={scene.particleSecondary} />
            </g>
          ))}
        </g>
      );

    case 'event-diwali':
      return (
        <g>
          {/* Lotus rangoli medallion centered at horizon */}
          <g transform="translate(120, 74)" opacity="0.55">
            <circle cx="0" cy="0" r="24" fill="none" stroke={scene.rimLight} strokeWidth="0.9" />
            <circle cx="0" cy="0" r="14" fill="none" stroke={scene.particleSecondary} strokeWidth="0.9" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <ellipse
                key={a}
                cx="0"
                cy="-18"
                rx="3.2"
                ry="6"
                fill={scene.particleColor}
                opacity="0.6"
                transform={`rotate(${a})`}
              />
            ))}
          </g>
          {/* Parapet & row of sculpted earthen clay diyas */}
          <rect x="0" y="72" width="240" height="16" fill={scene.floorTint} />
          {[38, 79, 120, 161, 202].map((dx, i) => {
            const lift = i === 2 ? -4 : 0;
            return (
              <g key={dx} transform={`translate(${dx}, ${72 + lift})`}>
                <ellipse cx="0" cy="-12" rx="10" ry="12" fill={scene.particleColor} opacity="0.24" />
                <path d="M -11 -2 Q 0 5 11 -2 L 7 2 L -7 2 Z" fill="#8f4930" stroke={scene.rimLight} strokeWidth="0.7" />
                <path d="M 0 -17 Q 4.5 -8 0 -3 Q -4.5 -8 0 -17 Z" fill={scene.particleColor} />
                <path d="M 0 -13 Q 2 -7 0 -4 Q -2 -7 0 -13 Z" fill={scene.keyLight} />
              </g>
            );
          })}
          {/* Rising golden sparks */}
          <circle cx="60" cy="36" r="1.2" fill={scene.particleSecondary} />
          <circle cx="102" cy="24" r="1.4" fill={scene.particleColor} />
          <circle cx="144" cy="28" r="1.1" fill={scene.particleSecondary} />
          <circle cx="182" cy="38" r="1.3" fill={scene.particleColor} />
        </g>
      );

    case 'event-hanukkah':
      return (
        <g>
          {/* Evening starlight outside window */}
          <circle cx="38" cy="22" r="1.3" fill={scene.particleColor} opacity="0.85" />
          <circle cx="62" cy="14" r="1" fill={scene.particleSecondary} opacity="0.75" />
          <circle cx="186" cy="18" r="1.4" fill={scene.particleColor} opacity="0.9" />
          <circle cx="212" cy="30" r="1.1" fill={scene.particleSecondary} opacity="0.7" />
          {/* Parapet sill */}
          <rect x="0" y="74" width="240" height="14" fill={scene.floorTint} />
          {/* 9-branched brass Hanukkiah */}
          <g transform="translate(120, 74)">
            {/* Base & central stem */}
            <path d="M -14 0 L 14 0 L 8 -4 L -8 -4 Z" fill={scene.rimLight} />
            <rect x="-1.6" y="-42" width="3.2" height="38" fill={scene.rimLight} />
            {/* 4 semicircular pairs of branches */}
            {[12, 20, 28, 36].map((span) => (
              <path
                key={span}
                d={`M ${-span} -34 A ${span} ${span * 0.52} 0 0 0 ${span} -34`}
                fill="none"
                stroke={scene.rimLight}
                strokeWidth="1.4"
              />
            ))}
            {/* 8 candle tapers + raised central shamash */}
            {[-36, -28, -20, -12, 0, 12, 20, 28, 36].map((cx) => {
              const isShamash = cx === 0;
              const yBase = isShamash ? -42 : -34;
              const candleH = 8;
              const yFlame = yBase - candleH;
              return (
                <g key={cx}>
                  <rect x={cx - 1.5} y={yFlame} width="3" height={candleH} fill={scene.particleSecondary} />
                  <ellipse cx={cx} cy={yFlame - 3.5} rx="4.2" ry="5.5" fill={scene.particleColor} opacity="0.24" />
                  <path d={`M ${cx} ${yFlame - 7} Q ${cx + 2.2} ${yFlame - 2.5} ${cx} ${yFlame - 0.5} Q ${cx - 2.2} ${yFlame - 2.5} ${cx} ${yFlame - 7} Z`} fill={scene.keyLight} />
                </g>
              );
            })}
          </g>
          {/* Dreidel silhouette resting beside the base */}
          <g transform="translate(184, 67) rotate(12)">
            <rect x="-4" y="-5" width="8" height="7" rx="0.8" fill={scene.particleSecondary} stroke={scene.rimLight} strokeWidth="0.7" />
            <line x1="0" y1="-9" x2="0" y2="-5" stroke={scene.rimLight} strokeWidth="1.4" strokeLinecap="round" />
            <polygon points="-4,2 4,2 0,6" fill={scene.rimLight} />
          </g>
        </g>
      );

    case 'event-solstice-winter':
      return (
        <g>
          {/* Soft winter aurora ribbon across upper sky */}
          <path
            d="M 0 28 Q 56 12 118 26 Q 178 40 240 18 L 240 34 Q 178 52 118 38 Q 56 26 0 42 Z"
            fill={scene.fillLight}
            opacity="0.28"
          />
          {/* Snow-capped pine silhouette ridge */}
          <path d="M 0 70 Q 80 62 162 70 Q 204 65 240 70 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {[22, 46, 194, 218].map((px, i) => {
            const h = i % 2 === 0 ? 30 : 22;
            const y0 = 70;
            return (
              <g key={px}>
                <polygon points={`${px},${y0 - h} ${px - 10},${y0} ${px + 10},${y0}`} fill="#0b1413" />
                <polygon points={`${px},${y0 - h} ${px - 4},${y0 - h + 11} ${px + 4},${y0 - h + 11}`} fill={scene.particleColor} opacity="0.82" />
              </g>
            );
          })}
          {/* Yule hearth glow + holly sprig & berries */}
          <ellipse cx="120" cy="70" rx="28" ry="12" fill={scene.horizonGlow} opacity="0.28" />
          <g transform="translate(120, 66)">
            <path d="M -14 2 Q -6 -8 0 0 Q -7 8 -14 2 Z" fill="#2e5c4a" stroke="#75a38d" strokeWidth="0.6" />
            <path d="M 14 2 Q 6 -8 0 0 Q 7 8 14 2 Z" fill="#2e5c4a" stroke="#75a38d" strokeWidth="0.6" />
            <circle cx="-2" cy="1" r="2.2" fill="#c94336" />
            <circle cx="2.5" cy="1.5" r="2.1" fill="#c94336" />
            <circle cx="0" cy="-2" r="2" fill="#e05848" />
          </g>
          {/* Crisp geometric snowflakes */}
          {[
            { x: 86, y: 26, r: 4 },
            { x: 158, y: 34, r: 3.5 },
          ].map((sf, idx) => (
            <g key={idx} transform={`translate(${sf.x}, ${sf.y})`} stroke={scene.particleColor} strokeWidth="0.9" strokeLinecap="round" opacity="0.85">
              <line x1={-sf.r} y1="0" x2={sf.r} y2="0" />
              <line x1="0" y1={-sf.r} x2="0" y2={sf.r} />
              <line x1={-sf.r * 0.7} y1={-sf.r * 0.7} x2={sf.r * 0.7} y2={sf.r * 0.7} />
              <line x1={-sf.r * 0.7} y1={sf.r * 0.7} x2={sf.r * 0.7} y2={-sf.r * 0.7} />
            </g>
          ))}
        </g>
      );

    case 'event-christmas':
      return (
        <g>
          {/* Luminous Christmas Eve full moon illuminating Santa's flight */}
          <circle cx="56" cy="30" r="24" fill={scene.keyLight} opacity="0.14" />
          <circle cx="56" cy="30" r="15" fill={scene.keyLight} opacity="0.94" />

          {/* Snow-covered pine horizon & cozy lit village cottage */}
          <path d="M 0 69 Q 62 60 126 68 Q 186 61 240 69 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          <path d="M 0 74 Q 72 67 140 73 Q 194 67 240 74 L 240 88 L 0 88 Z" fill="#dbe6ea" />
          {[14, 212, 228].map((px, i) => {
            const h = i === 1 ? 26 : 20;
            return (
              <g key={px}>
                <polygon points={`${px},${72 - h} ${px - 8},72 ${px + 8},72`} fill="#172822" />
                <polygon points={`${px},${72 - h} ${px - 3.5},${72 - h + 8} ${px + 3.5},${72 - h + 8}`} fill="#e8eff2" />
              </g>
            );
          })}
          {/* Tiny warm glowing cabin bottom-left */}
          <g transform="translate(27, 65)">
            <rect x="0" y="3" width="12" height="7" fill="#3a2822" />
            <polygon points="-2,3 6,-3 14,3" fill="#dbe6ea" />
            <rect x="3" y="5" width="2.5" height="2.5" fill={scene.particleSecondary} />
            <rect x="7" y="5" width="2.5" height="2.5" fill={scene.particleSecondary} />
          </g>

          {/* Santa Claus riding his sleigh pulled by leaping reindeer */}
          <g transform="translate(80, 35) rotate(-7)">
            {/* Curved golden sleigh runners & struts */}
            <path
              d="M -10 18 Q 14 22 36 16 Q 43 14 41 8"
              fill="none"
              stroke={scene.particleSecondary}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line x1="2" y1="12" x2="2" y2="19" stroke={scene.particleSecondary} strokeWidth="1.2" />
            <line x1="24" y1="12" x2="24" y2="18" stroke={scene.particleSecondary} strokeWidth="1.2" />

            {/* Bulging gift sack & wrapped presents behind Santa */}
            <path d="M -3 11 C -6 3 1 -2 8 2 C 11 4 10 10 9 12 Z" fill="#5e3b2e" />
            <rect x="1" y="-1" width="5" height="5" rx="0.6" fill={scene.particleSecondary} transform="rotate(-12 3.5 1.5)" />
            <rect x="5" y="1" width="4.5" height="4.5" rx="0.6" fill={scene.fillLight} transform="rotate(8 7 3)" />

            {/* Santa Claus seated holding the reins */}
            <path d="M 11 9 C 10 2 14 -1 19 -1 C 22 -1 24 2 24 8 Z" fill="#c4342d" />
            <path d="M 19 2 L 28 3" stroke="#c4342d" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="28" cy="3" r="1.4" fill="#f2f5f7" />
            <circle cx="17.5" cy="-3.5" r="3.2" fill="#ffe2c8" />
            <path d="M 15.5 -2 Q 19 3 21.5 -1.5 Q 19.5 -3.5 15.5 -2 Z" fill={scene.particleColor} />
            <path d="M 14 -5.5 Q 16.5 -12 9.5 -10.5 Q 12.5 -7.5 14.5 -5 Z" fill="#c4342d" />
            <line x1="14" y1="-5.2" x2="20.5" y2="-4.8" stroke={scene.particleColor} strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="9.2" cy="-10.5" r="1.5" fill={scene.particleColor} />

            {/* Ornate crimson & gold sleigh carriage */}
            <path
              d="M -8 4 C -10 10 -4 15 14 15 L 31 15 C 36 15 38 10 34 6 C 31 9 26 9 21 8 L 4 8 C -2 8 -4 5 -8 4 Z"
              fill="#b82e28"
            />
            <path
              d="M -8 4 C -4 5 -2 8 4 8 L 21 8 C 26 9 31 9 34 6"
              fill="none"
              stroke={scene.particleSecondary}
              strokeWidth="1.1"
              strokeLinecap="round"
            />

            {/* Golden reins linking Santa's hands to reindeer */}
            <path
              d="M 28 3 Q 44 5 64 -1 Q 82 2 104 -6"
              fill="none"
              stroke={scene.particleSecondary}
              strokeWidth="0.85"
              opacity="0.9"
            />

            {/* Trailing reindeer (parallax depth) */}
            <g transform="translate(50, -3) scale(0.88)">
              <path
                d="M 0 4 Q -3 3 -4 1 Q -1 1 2 2 Q 9 1 16 1 Q 19 -4 21 -7 Q 22 -9 26 -8 Q 27 -7 26 -6 Q 23 -5 22 -3 Q 21 1 18 4 Q 19 8 22 10 L 20 11 Q 17 9 15 5 Q 10 6 5 5 Q 2 8 -3 10 L -4 9 Q 0 6 2 4 Z"
                fill="#8f5b3f"
              />
              <path d="M 17 3 Q 21 5 24 3" fill="none" stroke="#8f5b3f" strokeWidth="1.6" strokeLinecap="round" />
              <path
                d="M 22 -8 Q 20 -13 17 -15 M 20 -12 L 22 -14 M 23 -8 Q 25 -13 23 -16"
                fill="none"
                stroke={scene.particleSecondary}
                strokeWidth="0.95"
                strokeLinecap="round"
              />
            </g>

            {/* Lead reindeer with glowing red nose */}
            <g transform="translate(84, -7) scale(0.95)">
              <path
                d="M 0 4 Q -3 3 -4 1 Q -1 1 2 2 Q 9 1 16 1 Q 19 -4 21 -7 Q 22 -9 26 -8 Q 27 -7 26 -6 Q 23 -5 22 -3 Q 21 1 18 4 Q 19 8 22 10 L 20 11 Q 17 9 15 5 Q 10 6 5 5 Q 2 8 -3 10 L -4 9 Q 0 6 2 4 Z"
                fill="#a86d4c"
              />
              <path d="M 17 3 Q 21 5 24 3" fill="none" stroke="#a86d4c" strokeWidth="1.6" strokeLinecap="round" />
              <path
                d="M 22 -8 Q 20 -13 17 -15 M 20 -12 L 22 -14 M 23 -8 Q 25 -13 23 -16"
                fill="none"
                stroke={scene.particleSecondary}
                strokeWidth="1"
                strokeLinecap="round"
              />
              <circle cx="26.8" cy="-7" r="3.4" fill="#ef473a" opacity="0.35" />
              <circle cx="26.8" cy="-7" r="1.4" fill="#ff5447" />
            </g>
          </g>

          {/* Gentle snowfall motes */}
          <g fill={scene.particleColor}>
            <circle cx="22" cy="18" r="1.2" opacity="0.7" />
            <circle cx="96" cy="14" r="1" opacity="0.55" />
            <circle cx="148" cy="16" r="1.3" opacity="0.75" />
            <circle cx="222" cy="18" r="1.1" opacity="0.65" />
            <circle cx="42" cy="54" r="1.1" opacity="0.6" />
            <circle cx="122" cy="58" r="1.3" opacity="0.7" />
            <circle cx="176" cy="52" r="1" opacity="0.6" />
          </g>
        </g>
      );

    case 'event-nye':
      return (
        <g>
          {/* Radial golden firework bursts */}
          {[
            { cx: 56, cy: 26, r: 14, color: scene.particleColor },
            { cx: 186, cy: 22, r: 16, color: scene.keyLight },
          ].map((fw, idx) => (
            <g key={idx} transform={`translate(${fw.cx}, ${fw.cy})`}>
              <circle cx="0" cy="0" r={fw.r * 0.9} fill={fw.color} opacity="0.14" />
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1={-fw.r * 0.35}
                  x2="0"
                  y2={-fw.r}
                  stroke={fw.color}
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeDasharray="3 2"
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r="1.8" fill={scene.particleSecondary} />
            </g>
          ))}
          {/* Midnight skyline horizon */}
          <path d="M 0 72 L 24 72 L 24 64 L 36 64 L 36 72 L 64 72 L 64 60 L 78 60 L 78 72 L 164 72 L 164 62 L 180 62 L 180 72 L 210 72 L 210 66 L 222 66 L 222 72 L 240 72 L 240 88 L 0 88 Z" fill={scene.floorTint} />
          {/* Popped archive jar centered at midnight */}
          <g transform="translate(108, 38)">
            <rect
              x="2"
              y="10"
              width="20"
              height="26"
              rx="4"
              fill={scene.skyBottom}
              fillOpacity="0.65"
              stroke={scene.keyLight}
              strokeWidth="1.3"
            />
            <rect x="6" y="7" width="12" height="3" rx="1" fill="none" stroke={scene.rimLight} strokeWidth="1.1" />
            <rect x="14" y="-3" width="10" height="4.5" rx="1.2" fill={scene.rimLight} transform="rotate(24 19 -1)" />
            <polygon points="12,-10 13.5,-6 17,-5 13.5,-4 12,0 10.5,-4 7,-5 10.5,-6" fill={scene.particleColor} />
          </g>
          <circle cx="94" cy="36" r="1.1" fill={scene.particleSecondary} opacity="0.85" />
          <circle cx="148" cy="40" r="1.2" fill={scene.particleColor} opacity="0.9" />
        </g>
      );

    default:
      return (
        <g>
          <circle cx="192" cy="30" r="14" fill={scene.keyLight} opacity="0.8" />
          <path d="M 0 70 Q 90 60 240 70 L 240 88 L 0 88 Z" fill={scene.floorTint} />
        </g>
      );
  }
}
