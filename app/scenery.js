'use client';

const PALETTES = {
  dawn: {
    skyTop: '#f3c1ae', skyMid: '#f7d6c4', skyBot: '#ead7e7',
    glow: '#ffe4b5', glowOpacity: 0.65, isNight: false,
    mtnBack: '#b7a0b8', mtnMid: '#917e9b', mtnFront: '#6f5f7d', snow: '#fff8f5',
    mist: 'rgba(255, 240, 232, 0.32)',
    hillBack: '#94ad7a', hillFront: '#73915a', treeDark: '#475e36', treeLight: '#5a7545',
    cabinWall: '#6f4e45', cabinRoof: '#432e29', windowGlow: '#ffe082',
    starsOpacity: 0, cloudOpacity: 0.76,
  },
  day: {
    skyTop: '#a8d5ee', skyMid: '#cfe8f6', skyBot: '#e9f4f9',
    glow: '#fff8d6', glowOpacity: 0.75, isNight: false,
    mtnBack: '#98adc4', mtnMid: '#768ea8', mtnFront: '#5a718c', snow: '#ffffff',
    mist: 'rgba(240, 249, 255, 0.36)',
    hillBack: '#8cb372', hillFront: '#6c9653', treeDark: '#3f6132', treeLight: '#527a41',
    cabinWall: '#7a5448', cabinRoof: '#4d332c', windowGlow: '#fff4c2',
    starsOpacity: 0, cloudOpacity: 0.88,
  },
  dusk: {
    skyTop: '#e4b7cf', skyMid: '#d8b2ce', skyBot: '#c6b1cf',
    glow: '#ffd6ba', glowOpacity: 0.55, isNight: false,
    mtnBack: '#a58eb0', mtnMid: '#856e94', mtnFront: '#675378', snow: '#f8eff6',
    mist: 'rgba(245, 224, 238, 0.26)',
    hillBack: '#89a36f', hillFront: '#6d8754', treeDark: '#405631', treeLight: '#516c3e',
    cabinWall: '#6a4942', cabinRoof: '#3d2825', windowGlow: '#ffd56b',
    starsOpacity: 0.22, cloudOpacity: 0.7,
  },
  night: {
    skyTop: '#111629', skyMid: '#1c233d', skyBot: '#2b3252',
    glow: '#9db4e8', glowOpacity: 0.28, isNight: true,
    mtnBack: '#394060', mtnMid: '#2b314c', mtnFront: '#21263d', snow: '#cad3e8',
    mist: 'rgba(55, 65, 102, 0.28)',
    hillBack: '#354a36', hillFront: '#283b29', treeDark: '#1b2b1d', treeLight: '#243827',
    cabinWall: '#422d2a', cabinRoof: '#251817', windowGlow: '#ffcf56',
    starsOpacity: 0.92, cloudOpacity: 0.2,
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
            <stop offset="0%" stopColor={p.skyTop} />
            <stop offset="54%" stopColor={p.skyMid} />
            <stop offset="100%" stopColor={p.skyBot} />
          </linearGradient>
          <radialGradient id="celestialGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={p.glow} stopOpacity={p.glowOpacity} />
            <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="valleyMist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.mist} stopOpacity="0" />
            <stop offset="50%" stopColor={p.mist} />
            <stop offset="100%" stopColor={p.mist} stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#skyGrad)" />

        {/* Sun / Moon atmospheric halo */}
        <circle cx="1140" cy="210" r="220" fill="url(#celestialGlow)" />
        {p.isNight ? (
          <path d="M1152,168 A26,26 0 1,0 1180,204 A20,20 0 1,1 1152,168 Z" fill="#eef3ff" opacity="0.9" />
        ) : (
          <circle cx="1140" cy="210" r="26" fill={p.glow} opacity="0.72" />
        )}

        {/* Stars */}
        <g fill="#ffffff" opacity={p.starsOpacity}>
          <circle cx="240" cy="90" r="1.5" /><circle cx="420" cy="130" r="1.2" />
          <circle cx="590" cy="70" r="1.8" /><circle cx="780" cy="115" r="1.3" />
          <circle cx="1010" cy="85" r="1.6" /><circle cx="1180" cy="145" r="1.4" />
          <circle cx="1310" cy="95" r="1.7" /><circle cx="340" cy="195" r="1.1" />
          <circle cx="870" cy="160" r="1.2" /><circle cx="1260" cy="210" r="1.3" />
          <circle cx="670" cy="190" r="1.4" /><circle cx="940" cy="110" r="1.2" />
        </g>

        {/* Clouds */}
        <g fill="#ffffff" opacity={p.cloudOpacity}>
          <ellipse cx="480" cy="260" rx="58" ry="20" />
          <ellipse cx="515" cy="252" rx="42" ry="24" />
          <ellipse cx="452" cy="258" rx="34" ry="17" />
          <ellipse cx="1080" cy="245" rx="64" ry="22" />
          <ellipse cx="1115" cy="236" rx="44" ry="25" />
          <ellipse cx="1048" cy="244" rx="36" ry="18" />
          <ellipse cx="1265" cy="315" rx="52" ry="17" />
          <ellipse cx="1295" cy="308" rx="35" ry="20" />
        </g>

        {/* Back Mountain Range */}
        <polygon points="140,610 340,420 510,580 680,415 840,565 1080,395 1290,570 1440,460 1440,700 140,700" fill={p.mtnBack} />
        <rect x="0" y="490" width="1440" height="140" fill="url(#valleyMist)" />

        {/* Mid Mountain Range & Snow Caps */}
        <polygon points="80,635 285,465 440,605 630,435 790,595 942,330 1110,575 1255,445 1440,610 1440,730 80,730" fill={p.mtnMid} />
        <polygon points="942,330 905,392 928,384 945,398 965,382 982,394" fill={p.snow} />
        <polygon points="630,435 602,482 622,475 638,487 658,476" fill={p.snow} />
        <polygon points="1255,445 1228,488 1248,481 1264,492 1280,482" fill={p.snow} />
        <polygon points="285,465 262,504 278,498 292,507 308,499" fill={p.snow} />

        {/* Front Ridges */}
        <polygon points="0,660 220,520 405,635 560,510 740,645 942,460 1150,640 1360,530 1440,580 1440,760 0,760" fill={p.mtnFront} opacity="0.55" />

        {/* Summit Flag */}
        <line x1="942" y1="330" x2="942" y2="298" stroke="#ffffff" strokeWidth="2.2" />
        <polygon points="942,299 966,307 942,315" fill="#2d3b1e" />

        {/* Rolling Green Hills */}
        <path d="M0,625 Q320,565 660,620 T1440,595 L1440,900 L0,900 Z" fill={p.hillBack} />
        <path d="M0,670 Q420,610 860,655 T1440,635 L1440,900 L0,900 Z" fill={p.hillFront} />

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

        {/* Cozy Cabin + Chimney Smoke */}
        <g transform="translate(1152, 578)">
          <rect x="38" y="4" width="6" height="12" fill={p.cabinRoof} />
          <path d="M41,2 Q46,-6 40,-13 T44,-24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="6" y="18" width="44" height="28" rx="2" fill={p.cabinWall} />
          <polygon points="0,20 28,0 56,20" fill={p.cabinRoof} />
          <rect x="14" y="25" width="10" height="10" rx="1.5" fill={p.windowGlow} />
          <rect x="31" y="28" width="10" height="18" rx="1" fill="#3b2622" />
        </g>

        {/* Base Camp Tent */}
        <g transform="translate(866, 616)">
          <polygon points="0,26 18,0 36,26" fill="#d86c70" />
          <polygon points="13,26 18,12 23,26" fill="#5b2b30" />
        </g>

        {/* Winding Dotted Trail */}
        <path d="M 910,625 Q 955,600 915,565 T 918,495 T 926,415 T 942,340"
          fill="none" stroke="rgba(255,255,255,0.88)" strokeWidth="2.6" strokeDasharray="4 7" strokeLinecap="round" />

        {/* Hiker & Progress Badge */}
        <g transform={`translate(${hiker.x}, ${hiker.y})`}>
          <circle cx="0" cy="-10" r="4.5" fill="#2d3b1e" />
          <rect x="-4" y="-5" width="8" height="10" rx="3" fill="#e06d53" />
          <line x1="-2" y1="5" x2="-4" y2="12" stroke="#2d3b1e" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="5" x2="4" y2="12" stroke="#2d3b1e" strokeWidth="2" strokeLinecap="round" />
          <g transform="translate(0, -28)">
            <rect x="-19" y="-10" width="38" height="18" rx="9" fill="rgba(255,255,255,0.92)" />
            <text x="0" y="2.5" textAnchor="middle" fontFamily="sans-serif" fontSize="10" fontWeight="700" fill="#2d3b1e">{pctLabel}</text>
          </g>
        </g>
      </svg>
    </div>
  );
}
