'use client';

const enumerate = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start);
const random = n => {
  const v = Math.sin(7143 * n + 104.8) * 7263.164;
  return v - Math.floor(v);
};

export function resolveTheme(choice) {
  if (choice && choice !== 'auto') return choice;
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function resolveSeason(choice) {
  if (choice && choice !== 'auto') return choice;
  const m = new Date().getMonth(); // 0 = Jan
  if (m === 11 || m <= 1) return 'winter';
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  return 'autumn';
}

const trailCurves = [
  [1387, 1138, 1576, 1153, 1752, 1117, 1745, 1041],
  [1745, 1041, 1741, 986, 1390, 988, 1397, 903],
  [1397, 903, 1402, 809, 1680, 842, 1676, 756],
  [1676, 756, 1673, 702, 1481, 719, 1485, 659],
  [1485, 659, 1488, 605, 1594, 593, 1578, 551],
  [1578, 551, 1558, 512, 1540, 489, 1542, 433],
];

function pathPoints() {
  let length = 0;
  const points = [];
  for (const c of trailCurves) {
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, r = 1 - t;
      const at = k => c[k] * r ** 3 + 3 * c[k + 2] * r * r * t + 3 * c[k + 4] * r * t * t + c[k + 6] * t ** 3;
      const x = at(0), y = at(1), p = points[points.length - 1];
      if (p) length += Math.hypot(x - p.x, y - p.y);
      points.push({ x, y, length });
    }
  }
  return frac => points.find(p => p.length >= Math.max(0, frac) * length) || points[points.length - 1];
}

const point = pathPoints();
const stones = enumerate(93, 1).map(i => point(i / 93));

const ridgeTrees = [
  [932, 1018, 1.1],
  [1036, 1056, 0.7],
  [1867, 1028, 0.75],
  [2389, 1021, 0.94],
  [2547, 1016, 0.81],
  [157, 1047, 1.42],
  [2915, 1062, 1.57],
];

const grassCoords = [
  [24, 1166, 0.7], [266, 1175, 0.76], [299, 1206, 0.7], [756, 1210, 0.9],
  [771, 1196, 0.85], [762, 1185, 1], [770, 1171, 0.7], [824, 1205, 0.95],
  [842, 1188, 0.8], [955, 1183, 0.9], [1068, 1189, 0.59], [1251, 1216, 0.87],
  [1518, 1198, 0.84], [1531, 1197, 0.92], [1616, 1195, 0.9], [1642, 1199, 0.86],
  [1806, 1208, 0.94], [1969, 1171, 1.1], [2101, 1208, 0.7], [2151, 1210, 0.67],
  [2498, 1208, 0.61], [2956, 1170, 0.73], [3000, 1178, 0.8],
];

const flowerCoords = [
  [1074, 1168, 0.8], [1144, 1158, 0.68], [1213, 1172, 1], [1186, 1197, 1],
  [1296, 1163, 0.93], [1492, 1153, 1], [1582, 1180, 0.62], [1611, 1163, 0.76],
  [1739, 1197, 0.87], [1842, 1197, 0.68], [1898, 1212, 1], [2007, 1200, 1],
  [2151, 1162, 0.8], [2217, 1189, 0.83], [2388, 1183, 1], [2527, 1185, 0.52],
  [2556, 1180, 0.67], [2927, 1195, 0.87],
];

const OUTFITS = {
  female: {
    spring: { jacket: '#e97786', shade: '#b8446c', hat: '#efb7ac', trim: '#fff1db', pack: '#58786c', pants: '#393357' },
    summer: { jacket: '#fff2c7', shade: '#f6a53b', hat: '#f7ce79', trim: '#fff4d6', pack: '#ac5746', pants: '#145262' },
    autumn: { jacket: '#bb4a36', shade: '#803252', hat: '#f9b842', trim: '#ffe294', pack: '#49524c', pants: '#3a324c' },
    winter: { jacket: '#ce4770', shade: '#932148', hat: '#554782', trim: '#ffebdd', pack: '#845442', pants: '#2c284a' },
  },
  male: {
    spring: { jacket: '#408573', shade: '#235e59', hat: '#25584e', trim: '#e0efc0', pack: '#a5563d', pants: '#313757' },
    summer: { jacket: '#5eacd2', shade: '#347697', hat: '#f4c568', trim: '#fff1bb', pack: '#95462f', pants: '#29415a' },
    autumn: { jacket: '#c98042', shade: '#965142', hat: '#70404a', trim: '#fee5b9', pack: '#2d4b49', pants: '#3c3650' },
    winter: { jacket: '#5365ad', shade: '#313e80', hat: '#d65d45', trim: '#fff3e6', pack: '#6b4c3e', pants: '#2c284a' },
  },
};

export function HikerFigure({ avatar = 'male', season = 'winter' }) {
  const resolved = resolveSeason(season);
  const outfit = (OUTFITS[avatar] || OUTFITS.male)[resolved] || OUTFITS.male.winter;
  return (
    <g>
      <ellipse cx="0" cy="4" rx="22" ry="6" fill="rgba(40,30,50,0.22)" />
      <line x1="16" y1="-22" x2="22" y2="5" stroke="#5b3b2e" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="-20" y="-44" width="16" height="26" rx="5" fill={outfit.pack} />
      <line x1="-6" y1="-16" x2="-9" y2="3" stroke={outfit.pants} strokeWidth="7" strokeLinecap="round" />
      <line x1="6" y1="-16" x2="10" y2="3" stroke={outfit.pants} strokeWidth="7" strokeLinecap="round" />
      <rect x="-13" y="-46" width="26" height="32" rx="9" fill={outfit.jacket} />
      <path d="M0 -46 H13 V-14 H0 Z" fill={outfit.shade} opacity="0.35" />
      {avatar === 'female' && (
        <path d="M-11 -60 Q-24 -52 -20 -36 Q-14 -40 -11 -48 Z" fill="#2d2438" />
      )}
      <circle cx="0" cy="-60" r="14" fill="#fbd8c5" />
      <circle cx="-4" cy="-61" r="2" fill="#2d2438" />
      <circle cx="5" cy="-61" r="2" fill="#2d2438" />
      <path d="M-15 -65 Q0 -84 15 -65 Z" fill={outfit.hat} />
      <rect x="-16" y="-68" width="32" height="7" rx="3.5" fill={outfit.trim} />
      <circle cx="0" cy="-78" r="5" fill={outfit.trim} />
    </g>
  );
}

export default function Scenery({ theme = 'auto', season = 'auto', avatar = 'male', progressPct = 0 }) {
  const period = resolveTheme(theme);
  const resolvedSeason = resolveSeason(season);
  const night = period === 'night';
  const clear = period === 'day';
  const winter = resolvedSeason === 'winter';
  const fireflies = resolvedSeason === 'summer';
  const petal = resolvedSeason === 'spring';
  const value = Math.max(0, Math.min(1, progressPct / 100));
  const hiker = point(value);
  const pctLabel = value === 1 ? 'Summit!' : `${Math.round(value * 100)}%`;

  const groveColors = resolvedSeason === 'spring'
    ? ['#d886a7', '#f5b5ca', '#ffdee0']
    : resolvedSeason === 'autumn'
      ? ['#ad4633', '#dc6435', '#f69c47']
      : ['#39735b', '#569650', '#90bc5d'];

  return (
    <div className="scenery-layer" data-period={period} data-season={resolvedSeason} aria-hidden="true">
      <svg className="mountains" viewBox="0 0 3024 1280" preserveAspectRatio="none">
        <defs>
          <linearGradient id="dawn" x2="0" y2="1">
            <stop stopColor="var(--sky-top)" />
            <stop offset=".4" stopColor="var(--sky-bottom)" />
            <stop offset=".73" stopColor="var(--sky-c)" />
            <stop offset="1" stopColor="var(--sky-c)" />
          </linearGradient>
          <radialGradient id="halo">
            <stop stopColor="var(--glow)" />
            <stop offset=".54" stopColor="var(--glow)" stopOpacity=".48" />
            <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="veil" x2="0" y2="1">
            <stop stopColor="var(--veil)" stopOpacity="0" />
            <stop offset=".19" stopColor="var(--veil)" stopOpacity=".027" />
            <stop offset="1" stopColor="var(--veil)" stopOpacity=".71" />
          </linearGradient>
          <linearGradient id="field" x2="0" y2="1">
            <stop stopColor="var(--far-ground)" />
            <stop offset="1" stopColor="var(--far-end)" />
          </linearGradient>
          <linearGradient id="ground" x2="0" y2="1">
            <stop stopColor="var(--field-a)" />
            <stop offset=".53" stopColor="var(--field-b)" />
            <stop offset="1" stopColor="var(--field-c)" />
          </linearGradient>
          <linearGradient id="mist" x2="0" y2="1">
            <stop stopColor="white" />
            <stop offset=".93" stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
          <mask id="fade">
            <rect width="3024" height="1280" fill="url(#mist)" />
          </mask>
          <radialGradient id="lamp">
            <stop stopColor="#ffe897" stopOpacity=".65" />
            <stop offset="1" stopColor="#ffdc65" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="smoke">
            <stop stopColor="#fff5e8" stopOpacity=".42" />
            <stop offset="1" stopColor="#f8e7ca" stopOpacity="0" />
          </radialGradient>
          <g id="fir">
            <path fill="#292a18" d="M-5.25 116H5.25V150H-5.25Z" />
            <path fill="var(--tree)" d="M0 0Q13 19 24 32Q17 32 12 30Q19 53 33 64Q23 65 17 62Q26 87 43 96Q33 97 23 95Q32 118 51 129Q33 132 0 132Q-33 132-51 129Q-32 118-23 95Q-33 97-43 96Q-26 87-17 62Q-23 65-33 64Q-19 53-12 30Q-17 32-24 32Q-13 19 0 0Z" />
            <path fill="var(--tree-light)" d="M0 0Q-13 19-24 32Q-17 32-12 30Q-19 53-33 64Q-23 65-17 62Q-26 87-43 96Q-33 97-23 95Q-32 118-51 129Q-33 132 0 132Z" />
            {winter && (
              <path
                d="M0 0Q13 19 24 32L13 30Q6 39-6 31L-24 32Z M-16 41Q0 50 16 41L27 58 15 54Q3 62-4 56L-27 58Z M-22 75Q-11 81 1 74Q11 80 22 75L34 91Q17 85 4 92Q-7 86-16 90L-35 90Z"
                fill="var(--snow)"
                opacity=".95"
              />
            )}
          </g>
          <g id="cloud">
            <path fill="var(--cloud)" d="M0 83Q0 69 20 64Q25 33 59 35Q77 -3 117 0Q161 1 171 38Q201 26 222 54Q258 57 258 82Q258 102 228 102H23Q1 102 0 83Z" />
            <path fill="var(--snow-side)" d="M5 79Q63 95 145 85Q203 79 257 86Q253 102 226 102H23Q-2 102 5 79Z" />
          </g>
          <g id="flower">
            <circle r="6" fill="#f3d6e7" />
            <circle r="3.3" fill="#f7d36e" />
          </g>
          <path id="grass" d="M-9-20Q-4-13 0 1Q2-15 7-25" fill="none" stroke="var(--field-ink)" strokeWidth="2.6" strokeLinecap="round" />
        </defs>

        {/* Sky */}
        <g mask="url(#fade)">
        <g>
          <path d="M0 0H3024V1077H0Z" fill="url(#dawn)" />
          <ellipse cx="1167" cy={clear ? 570 : 712} rx="649" ry="457" fill="url(#halo)" opacity={night ? 0.35 : 1} />
          {night ? (
            <g>
              {enumerate(115).map(i => (
                <circle
                  key={i}
                  className="twinkle"
                  cx={random(i) * 3024}
                  cy={random(i + 1000) * 715}
                  r={random(i + 484) * 2.5 + 1}
                  fill="#fff"
                  style={{ animationDelay: `${-(i % 17) * 0.4}s` }}
                />
              ))}
              <path fill="#fff6d4" d="M1820 426a69 69 0 1 0 92 84a70 68 0 0 1-92-84Z" />
            </g>
          ) : (
            <circle cx="1170" cy={clear ? 571 : period === 'dawn' ? 659 : 734} r={clear ? 62 : 70} fill="var(--sun)" />
          )}
          <g opacity={night ? 0.53 : 0.9}>
            <g className="drift">
              <use href="#cloud" transform="translate(1814 124) scale(.51)" />
              <use href="#cloud" transform="translate(2002 287)" />
            </g>
            <g className="drift slow">
              <use href="#cloud" transform="translate(1642 256) scale(.61)" />
              <use href="#cloud" transform="translate(2650 122) scale(.76)" />
            </g>
          </g>
          {!night && !winter && (
            <g stroke="var(--peak-dark)" opacity=".8" strokeWidth="4" strokeLinecap="round" fill="none">
              <path transform="translate(30 101)" d="M1325 506q13-4 21 8q4-10 16-11M1258 470q16-2 21 9q5-13 18-14M1335 449q9 0 14 7q4-10 13-11" />
            </g>
          )}
        </g>

        {/* Terrain */}
        <g style={{ filter: 'var(--terrain-filter)' }}>
          <path fill="var(--ridge-light)" d="M0 726 128 869 343 574 801 929 1040 603 1336 989 1542 424 1800 843 1952 614 2092 798 2305 510 2607 899 2865 595 3024 780V1080H0Z" />
          <path fill="var(--ridge-dark)" d="M0 726 128 869 0 915ZM343 574 801 929 427 915 389 736ZM1040 603 1264 898 1053 941 1078 832 1017 706ZM1952 614 2092 798 1982 948 1946 824 1979 733ZM2305 510 2607 899 2304 914 2343 741 2282 614ZM2865 595 3024 780V995L2901 955 2846 841 2892 714Z" />
          <path fill="var(--snow)" d="M976 688 1040 603 1105 689 1072 673 1054 700 1021 674 1021 704 1004 671ZM1895 698 1952 614 2016 699 1999 685 1989 712 1971 685 1935 715 1920 683ZM2797 678 2865 595 2935 677 2916 665 2905 692 2883 665 2844 696 2827 664Z" />
          <path fill="var(--snow-side)" d="M1040 603 1105 689 1072 673 1054 700 1021 674ZM1952 614 2016 699 1999 685 1989 712 1971 685ZM2865 595 2935 677 2916 665 2905 692 2883 665Z" />
          <path fill="var(--peak-light)" d="M967 1008 1124 817 1328 1054Z" />
          <path fill="var(--peak-mid)" d="M1124 817 1261 974 1183 1000 1146 908Z" />
          <path fill="var(--hill-light)" d="M0 875 142 760 487 1051 785 710 1057 1029 1950 1067 2217 779 2371 923 2628 660 2944 961 3024 893V1079H0Z" />
          <path fill="var(--hill-dark)" d="M142 760 487 1051 211 1005 165 851ZM785 710 1057 1029 796 1017 796 908 826 802ZM2217 779 2371 923 2332 1034 2216 1033 2259 871ZM2628 660 2944 961 2871 1022 2693 1025 2693 861 2650 751Z" />

          {/* Main Summit */}
          <path fill="var(--peak-deep)" d="M1520 531 1718 587 1757 564 1830 682 1898 760 2085 1014 1726 1072 1462 1056Z" />
          <path fill="var(--peak-dark)" d="M1542 424 1599 491 1657 529 1718 587 1757 564 1776 719 1831 892 1922 1054 1448 1106 1382 778Z" />
          <path fill="var(--peak-light)" d="M1169 1033 1204 944 1308 745 1357 699 1441 549 1486 509 1542 424 1558 581 1549 607 1637 709 1606 807 1718 927 1694 1063Z" />
          <path fill="var(--peak-mid)" d="M1264 1021 1301 894 1378 719 1434 563 1499 602 1454 709 1369 818 1416 935 1372 1037ZM1549 607 1637 709 1606 807 1718 927 1694 1063 1599 1061 1626 948 1527 821 1564 710Z" />
          <path fill="var(--snow)" d="M1423 583 1441 549 1486 509 1542 424 1599 491 1657 529 1676 547 1668 595 1638 560 1611 625 1588 564 1558 581 1549 607 1534 629 1507 571 1477 614 1454 564Z" />
          <path fill="var(--snow-side)" d="M1542 424 1599 491 1657 529 1676 547 1668 595 1638 560 1611 625 1588 564 1558 581 1580 529Z" />
          <path fill="var(--snow)" d="M1702 573 1718 587 1757 564 1780 602 1761 644 1741 602 1718 622Z" />
          <path d="M0 638H3024V1091H0Z" fill="url(#veil)" />

          {/* Foothills & Pines */}
          <path fill="url(#field)" d="M0 1028 Q745 968 1336 1027 Q1670 1068 2103 1020 Q2577 984 3024 1012V1170H0Z" />
          <use href="#fir" transform="translate(932 909) scale(1)" />
          <use href="#fir" transform="translate(993 963) scale(0.74)" />
          <use href="#fir" transform="translate(1089 951) scale(0.67)" />
          <use href="#fir" transform="translate(1864 944) scale(0.74)" />
          <use href="#fir" transform="translate(1921 917) scale(1)" />
          <use href="#fir" transform="translate(2324 921) scale(0.89)" />
          <use href="#fir" transform="translate(2386 906) scale(1.09)" />
          <use href="#fir" transform="translate(2497 944) scale(0.78)" />
          <use href="#fir" transform="translate(3030 885) scale(1.16)" />

          {!winter && (
            <g>
              {ridgeTrees.map(([x, y, s], i) => {
                const [dark, mid, light] = resolvedSeason === 'autumn' && i % 2 ? ['#c37731', '#f29d3e', '#ffca57'] : groveColors;
                return (
                  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
                    <ellipse rx="48" ry="6" fill="#423356" opacity=".14" />
                    <path d="M-5 0 -3-85 -18-108 0-94 24-127 5-89 5 0Z" fill="#583548" />
                    <path fill={dark} d="M-11-39C-43-30-87-65-58-97Q-64-125-36-133Q-15-184 26-148Q50-148 53-118Q93-87 60-55Q46-31 15-39Z" />
                    <path fill={mid} d="M-5-47C-42-35-83-72-58-97Q-64-125-36-133Q-15-184 26-148Q50-148 53-118Q78-100 66-78Q50-67 40-82Q23-55 11-68Z" />
                    <path fill={light} d="M-58-97Q-64-125-36-133Q-15-184 26-148Q49-147 51-124Q39-129 36-115Q19-119 14-108Q-18-123-27-97Q-43-105-58-87Z" />
                    <path d="M1-33 0-70M0-49 -21-71M0-42 32-78M-11-60 -13-86" stroke="#674047" fill="none" strokeWidth="4" strokeLinecap="round" />
                  </g>
                );
              })}
            </g>
          )}

          {/* Foreground Ground & Path */}
          <path fill="url(#ground)" d="M0 1122C695 1122 1018 1077 1650 1102 S2197 1049 3024 1059V1300H0Z" />
          <path fill="var(--path)" d="M1659 1155Q1788 1111 1979 1112T2443 1081Q2265 1140 1659 1155Z" />

          {!winter && (
            <>
              <g>{grassCoords.map(([x, y, s], i) => <use key={i} href="#grass" transform={`translate(${x} ${y}) scale(${s})`} />)}</g>
              <g>{flowerCoords.map(([x, y, s], i) => <use key={i} href="#flower" transform={`translate(${x} ${y}) scale(${s})`} />)}</g>
            </>
          )}

          <use href="#fir" transform="translate(188 898) scale(2.53)" />
          <use href="#fir" transform="translate(65 986) scale(1.79)" />
          <use href="#fir" transform="translate(2627 1020) scale(1.8)" />
          <use href="#fir" transform="translate(2727 932) scale(2.25)" />

          {/* Cabin */}
          <ellipse cx="2144" cy="1091" rx="134" ry="10" fill="#374428" opacity=".52" />
          <path fill="#936153" d="M2033 1020 2079 963 2122 1017H2244V1086H2033Z" />
          <path fill="#a36e60" d="M2033 1020 2079 963 2122 1017V1086H2033Z" />
          <path fill="#321627" d="M2059 1086V1050a17.5 18 0 0 1 35 0V1086Z" />
          <circle cx="2086" cy="1066" r="2.5" fill="#f3d34b" />
          <circle cx="2077" cy="999" r="8" fill="#f4d55b" />
          <circle cx="2189" cy="1052" r="57" fill="url(#lamp)" />
          <rect x="2169" y="1032" width="42" height="35" rx="3" fill="#f6d451" />
          <path stroke="#401f2d" strokeWidth="3.7" d="M2190 1032V1068M2169 1049H2211" />
          <rect x="2163" y="1066" width="54" height="6" rx="2" fill="#3a1724" />
          <path d="M2201 936H2223V973H2201Z" fill="#653b4d" />
          <rect x="2198" y="928" width="29" height="10" rx="1" fill="#d9cce5" />
          <path fill="#51263e" d="M2015 1021 2077 940H2215L2259 1018H2136L2122 1026 2079 964 2031 1026Z" />
          <path fill="#3c1a30" d="M2015 1021 2077 947 2136 1018 2122 1026 2079 964 2031 1026Z" />
          {winter && (
            <path fill="#f4effe" d="M2019 1022Q2012 1021 2015 1015L2073 940H2215L2222 954C2202 961 2191 943 2169 955C2141 970 2142 935 2114 956L2088 959 2077 947Z" />
          )}
          <g className="smoke">
            <circle cx="2227" cy="885" r="15" fill="url(#smoke)" />
            <circle cx="2242" cy="846" r="21" fill="url(#smoke)" opacity=".5" />
          </g>

          {/* Winter Snow Drifts */}
          {winter && (
            <g fill="#fbfbff">
              <path opacity=".85" d="M750 1152 Q1002 1075 1229 1136 Q1004 1097 750 1152M1920 1156Q2196 1106 2468 1117Q2228 1117 1920 1156" />
              <ellipse cx="2153" cy="1091" rx="86" ry="7" opacity=".62" />
            </g>
          )}
        </g>

        {/* Tent */}
        <path d="M1242 1151 1268 1144M1346 1144 1372 1151" fill="none" stroke="#372139" strokeWidth="2.4" />
        <path fill="#be759d" d="M1255 1147Q1271 1104 1309 1085Q1343 1099 1359 1147Z" />
        <path fill="#d78bb6" d="M1255 1147Q1271 1104 1309 1085L1304 1147Z" />
        <path fill="#f5d052" d="M1290 1147Q1294 1116 1309 1085L1304 1147ZM1309 1085Q1325 1109 1324 1147H1312Z" />
        <circle cx="1309" cy="1126" r="63" fill="url(#lamp)" opacity=".43" />

        {/* 93-Stone Trail & 4 Milestone Flags */}
        <g className="trail">
          {stones.map(({ x, y }, i) => (
            <circle key={i} cx={x} cy={y} r={5.9 - i * 0.027} fill={(i + 1) / 93 <= value ? 'var(--marker)' : '#fff'} opacity=".95" />
          ))}
          {[
            [1737, 971, 0.82, 1.05, 0.23],
            [1409, 818, 0.79, 1.09, 0.5],
            [1593, 657, 0.72, 1.05, 0.75],
            [1542, 365, 1.31, 1.37, 1],
          ].map(([x, y, sx, sy, threshold]) => (
            <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`} key={x}>
              <path className="flag-fabric" fill={value >= threshold ? 'var(--marker)' : '#fff9ff'} d="M0 1C15-5 28 9 44 12C27 17 12 29 0 25Z" />
              <path d="M0 1V50" fill="none" stroke="#42273b" strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
        </g>

        {/* Detailed Hiker with Hat, Backpack, Walking Stick & Speech Bubble */}
        <g transform={`translate(${hiker.x} ${hiker.y})`}>
          <HikerFigure avatar={avatar} season={resolvedSeason} />
          {/* Speech Bubble */}
          <g transform="translate(0 -106)">
            <rect x="-42" y="-22" width="84" height="36" rx="18" fill="rgba(255,255,255,0.95)" />
            <text x="0" y="3" textAnchor="middle" fontFamily="sans-serif" fontSize="21" fontWeight="700" fill="#201b2a">{pctLabel}</text>
          </g>
        </g>

        {/* Seasonal Weather Particles */}
        <g className="particles">
          {enumerate(winter ? 66 : fireflies ? 28 : 34).map(i => {
            const x = random(i + 23) * 3024;
            const y = (fireflies ? 880 : 350) + random(i + 31) * (fireflies ? 303 : 762);
            return (
              <g key={i} transform={`translate(${x} ${y}) scale(${random(236 + i) * 0.62 + 0.68})`}>
                <g
                  className={fireflies ? 'spark' : 'sway'}
                  style={{
                    animationDelay: `${-random(683 + i) * 31}s`,
                    animationDuration: `${(fireflies ? 4 : 9) + random(i + 8) * (winter ? 9 : 6)}s`,
                  }}
                >
                  {fireflies ? (
                    <circle r={night ? 5 : 3} fill="#fff29e" />
                  ) : winter ? (
                    <circle r={random(i + 247) * 3 + 1.6} fill="#fff" opacity=".88" />
                  ) : (
                    <path
                      transform={`rotate(${random(i) * 360})`}
                      d="M-10 0Q2-10 12 0Q0 11-10 0"
                      opacity=".9"
                      fill={petal ? (i % 2 ? '#fff2ee' : '#ffbfde') : i % 2 ? '#e78234' : '#ffd579'}
                    />
                  )}
                </g>
              </g>
            );
          })}
        </g>
        </g>
      </svg>
    </div>
  );
}
