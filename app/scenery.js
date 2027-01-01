'use client';

const PALETTES = {
  dawn: {
    skyA: '#c58cb6', skyB: '#d498b3', skyC: '#e9b3b0',
    glow: '#ffe6be', sun: '#ffdd8e', isNight: false,
    ridgeLight: '#b5a1cd', ridgeDark: '#927db5',
    peakDeep: '#645180', peakDark: '#79618e', peakMid: '#a78eb4', peakLight: '#c2adc8',
    snow: '#faf7ff', snowSide: '#d6d0eb',
    hillLight: '#94aa6c', hillDark: '#7c8e52',
    treeDark: '#28334a', treeLight: '#42516a',
    starsOpacity: 0, cloudOpacity: 0.78,
  },
  day: {
    skyA: '#7dbfc6', skyB: '#a6d7cf', skyC: '#ffe0b2',
    glow: '#fff4bd', sun: '#ffde71', isNight: false,
    ridgeLight: '#97b5c1', ridgeDark: '#6f95aa',
    peakDeep: '#386677', peakDark: '#507d89', peakMid: '#7faab0', peakLight: '#a5c2bc',
    snow: '#f5faf8', snowSide: '#c9e2e8',
    hillLight: '#79a96b', hillDark: '#56855c',
    treeDark: '#133d34', treeLight: '#285e4a',
    starsOpacity: 0, cloudOpacity: 0.88,
  },
  dusk: {
    skyA: '#dda4bb', skyB: '#eab6c2', skyC: '#ffd4be',
    glow: '#fff1c5', sun: '#ffde8c', isNight: false,
    ridgeLight: '#c7abc4', ridgeDark: '#af89ab',
    peakDeep: '#755478', peakDark: '#91658a', peakMid: '#be8ea7', peakLight: '#d0a6b3',
    snow: '#fff4f1', snowSide: '#e3cbd6',
    hillLight: '#94aa6c', hillDark: '#7c8e52',
    treeDark: '#344126', treeLight: '#546332',
    starsOpacity: 0.14, cloudOpacity: 0.76,
  },
  night: {
    skyA: '#131629', skyB: '#1d223c', skyC: '#2d3354',
    glow: '#9db4e8', sun: '#fff6d4', isNight: true,
    ridgeLight: '#42496b', ridgeDark: '#323857',
    peakDeep: '#1f233b', peakDark: '#282d48', peakMid: '#373e61', peakLight: '#4a527a',
    snow: '#d7dff2', snowSide: '#a5b0cf',
    hillLight: '#334634', hillDark: '#263728',
    treeDark: '#17241a', treeLight: '#223526',
    starsOpacity: 0.92, cloudOpacity: 0.25,
  },
};

export function resolveTheme(choice) {
  if (choice && choice !== 'auto') return choice;
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

const TRAIL = [
  [910, 625], [955, 600], [915, 565], [965, 530],
  [918, 495], [960, 455], [926, 415], [948, 375], [942, 340],
];

function hikerCoords(pct) {
  const t = Math.max(0, Math.min(100, pct)) / 100;
  const idxF = t * (TRAIL.length - 1);
  const idx = Math.min(TRAIL.length - 2, Math.floor(idxF));
  const f = idxF - idx;
  const [x1, y1] = TRAIL[idx], [x2, y2] = TRAIL[idx + 1];
  return { x: x1 + (x2 - x1) * f, y: y1 + (y2 - y1) * f };
}

export default function Scenery({ theme = 'dusk', progressPct = 0 }) {
  const resolved = resolveTheme(theme);
  const p = PALETTES[resolved] || PALETTES.dusk;
  const hiker = hikerCoords(progressPct);
  const pctLabel = `${Math.round(progressPct)}%`;

  return (
    <div className="scenery-layer" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.skyA} />
            <stop offset="52%" stopColor={p.skyB} />
            <stop offset="100%" stopColor={p.skyC} />
          </linearGradient>
          <radialGradient id="celestialGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={p.glow} stopOpacity={p.isNight ? 0.32 : 0.85} />
            <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="campLamp">
            <stop stopColor="#ffe897" stopOpacity=".68" />
            <stop offset="1" stopColor="#ffdc65" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="chimneySmoke">
            <stop stopColor="#fff5e8" stopOpacity=".46" />
            <stop offset="1" stopColor="#f8e7ca" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#skyGrad)" />

        {/* Sun / Moon Halo */}
        <ellipse cx="1140" cy="220" rx="280" ry="200" fill="url(#celestialGlow)" />
        {p.isNight ? (
          <path d="M1152,168 A26,26 0 1,0 1180,204 A20,20 0 1,1 1152,168 Z" fill={p.sun} opacity="0.92" />
        ) : (
          <circle cx="1140" cy="220" r="28" fill={p.sun} opacity="0.88" />
        )}

        {/* Twinkling Stars */}
        <g fill="#ffffff" opacity={p.starsOpacity}>
          <circle className="twinkle" cx="240" cy="90" r="1.5" />
          <circle className="twinkle" style={{ animationDelay: '-1.2s' }} cx="420" cy="130" r="1.2" />
          <circle className="twinkle" style={{ animationDelay: '-2.5s' }} cx="590" cy="70" r="1.8" />
          <circle className="twinkle" style={{ animationDelay: '-0.7s' }} cx="780" cy="115" r="1.3" />
          <circle className="twinkle" style={{ animationDelay: '-3.1s' }} cx="1010" cy="85" r="1.6" />
          <circle className="twinkle" style={{ animationDelay: '-1.9s' }} cx="1180" cy="145" r="1.4" />
          <circle className="twinkle" style={{ animationDelay: '-0.4s' }} cx="1310" cy="95" r="1.7" />
          <circle className="twinkle" style={{ animationDelay: '-2.1s' }} cx="340" cy="195" r="1.1" />
          <circle className="twinkle" style={{ animationDelay: '-1.5s' }} cx="870" cy="160" r="1.2" />
          <circle className="twinkle" style={{ animationDelay: '-2.9s' }} cx="1260" cy="210" r="1.3" />
        </g>

        {/* Drifting Clouds */}
        <g fill="#ffffff" opacity={p.cloudOpacity}>
          <g className="drift">
            <ellipse cx="480" cy="255" rx="58" ry="20" />
            <ellipse cx="515" cy="247" rx="42" ry="24" />
            <ellipse cx="452" cy="253" rx="34" ry="17" />
          </g>
          <g className="drift slow">
            <ellipse cx="1080" cy="240" rx="64" ry="22" />
            <ellipse cx="1115" cy="231" rx="44" ry="25" />
            <ellipse cx="1048" cy="239" rx="36" ry="18" />
            <ellipse cx="1265" cy="310" rx="52" ry="17" />
            <ellipse cx="1295" cy="303" rx="35" ry="20" />
          </g>
        </g>

        {/* Distant Birds (day/dusk/dawn) */}
        {!p.isNight && (
          <g stroke={p.peakDark} opacity="0.55" strokeWidth="2" strokeLinecap="round" fill="none">
            <path d="M620 215 q7-3 11 5 q3-7 10-7" />
            <path d="M652 198 q8-2 11 6 q3-8 11-8" />
            <path d="M678 212 q6-1 9 5 q3-6 9-6" />
          </g>
        )}

        {/* Back Mountain Range */}
        <polygon points="140,610 340,420 510,580 680,415 840,565 1080,395 1290,570 1440,460 1440,700 140,700" fill={p.ridgeLight} />
        <polygon points="340,420 510,580 410,600 340,420" fill={p.ridgeDark} opacity="0.5" />
        <polygon points="1080,395 1290,570 1160,590 1080,395" fill={p.ridgeDark} opacity="0.45" />

        {/* Faceted Mid Mountain Range & Snow Caps */}
        <polygon points="80,635 285,465 440,605 630,435 790,595 942,330 1110,575 1255,445 1440,610 1440,730 80,730" fill={p.peakMid} />
        {/* Shadow facets */}
        <polygon points="942,330 1110,575 942,610" fill={p.peakDark} opacity="0.65" />
        <polygon points="630,435 790,595 630,620" fill={p.peakDark} opacity="0.55" />
        <polygon points="285,465 440,605 285,625" fill={p.peakDark} opacity="0.5" />

        {/* Snow caps with shadow side */}
        <polygon points="942,330 905,392 928,384 945,398 965,382 982,394" fill={p.snow} />
        <polygon points="942,330 945,398 965,382 982,394" fill={p.snowSide} />
        <polygon points="630,435 602,482 622,475 638,487 658,476" fill={p.snow} />
        <polygon points="630,435 638,487 658,476" fill={p.snowSide} />
        <polygon points="1255,445 1228,488 1248,481 1264,492 1280,482" fill={p.snow} />
        <polygon points="285,465 262,504 278,498 292,507 308,499" fill={p.snow} />

        {/* Front Ridges */}
        <polygon points="0,660 220,520 405,635 560,510 740,645 942,460 1150,640 1360,530 1440,580 1440,760 0,760" fill={p.peakDeep} opacity="0.55" />

        {/* Summit Flag */}
        <line x1="942" y1="330" x2="942" y2="298" stroke="#ffffff" strokeWidth="2.2" />
        <polygon points="942,299 966,307 942,315" fill="#32391e" />

        {/* Rolling Meadow Hills */}
        <path d="M0,625 Q320,565 660,620 T1440,595 L1440,900 L0,900 Z" fill={p.hillLight} />
        <path d="M0,670 Q420,610 860,655 T1440,635 L1440,900 L0,900 Z" fill={p.hillDark} />

        {/* Pine Trees */}
        <g>
          <polygon points="410,615 426,568 442,615" fill={p.treeDark} />
          <polygon points="445,622 465,558 485,622" fill={p.treeLight} />
          <polygon points="575,625 592,572 609,625" fill={p.treeDark} />
          <polygon points="615,630 634,565 653,630" fill={p.treeLight} />
          <polygon points="1030,625 1048,572 1066,625" fill={p.treeDark} />
          <polygon points="1065,632 1086,560 1107,632" fill={p.treeLight} />
          <polygon points="1240,618 1258,566 1276,618" fill={p.treeDark} />
          <polygon points="1275,626 1296,554 1317,626" fill={p.treeLight} />
          <polygon points="1318,622 1334,578 1350,622" fill={p.treeDark} />
        </g>

        {/* Cozy Cabin with Warm Lamp & Animated Smoke */}
        <g transform="translate(1152, 578)">
          <circle cx="19" cy="30" r="32" fill="url(#campLamp)" />
          <rect x="38" y="4" width="6" height="12" fill="#51263e" />
          <g className="smoke">
            <circle cx="42" cy="-5" r="5" fill="url(#chimneySmoke)" />
            <circle cx="46" cy="-16" r="7" fill="url(#chimneySmoke)" opacity="0.7" />
          </g>
          <rect x="6" y="18" width="44" height="28" rx="2" fill="#936153" />
          <polygon points="0,20 28,0 56,20" fill="#51263e" />
          <rect x="14" y="25" width="10" height="10" rx="1.5" fill="#f6d451" />
          <rect x="31" y="28" width="10" height="18" rx="1" fill="#321627" />
        </g>

        {/* Glowing Base Camp Tent */}
        <g transform="translate(866, 616)">
          <circle cx="18" cy="18" r="28" fill="url(#campLamp)" opacity="0.5" />
          <polygon points="0,26 18,0 36,26" fill="#be759d" />
          <polygon points="13,26 18,12 23,26" fill="#f5d052" />
        </g>

        {/* Winding Dotted Trail */}
        <path d="M 910,625 Q 955,600 915,565 T 918,495 T 926,415 T 942,340"
          fill="none" stroke="rgba(255,255,255,0.88)" strokeWidth="2.6" strokeDasharray="4 7" strokeLinecap="round" />

        {/* Hiker & Progress Badge */}
        <g transform={`translate(${hiker.x}, ${hiker.y})`}>
          <circle cx="0" cy="-10" r="4.5" fill="#32391e" />
          <rect x="-4" y="-5" width="8" height="10" rx="3" fill="#b86a78" />
          <line x1="-2" y1="5" x2="-4" y2="12" stroke="#32391e" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="5" x2="4" y2="12" stroke="#32391e" strokeWidth="2" strokeLinecap="round" />
          <g transform="translate(0, -28)">
            <rect x="-19" y="-10" width="38" height="18" rx="9" fill="rgba(255,255,255,0.92)" />
            <text x="0" y="2.5" textAnchor="middle" fontFamily="sans-serif" fontSize="10" fontWeight="700" fill="#32391e">{pctLabel}</text>
          </g>
        </g>
      </svg>
    </div>
  );
}
