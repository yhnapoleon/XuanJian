import { useEffect, useMemo } from 'react';

interface Palace {
  name: string;
  dz?: string;
  tg?: string;
  main_stars?: string[];
  aux_stars?: string[];
}

interface Props {
  palaces: Palace[];
  mingGong?: { tg?: string; dz?: string; shen_gong_dz?: string };
  onComplete: () => void;
}

interface RealStar {
  id: string;
  name: string;
  ra: number;
  dec: number;
  mag: number;
  group: string;
}

const HOUSE_COLORS = [
  '#f0c36a', '#ef806b', '#d66ff0', '#8b83ff',
  '#58aaff', '#43d4d2', '#55d58f', '#c7df68',
  '#f1d36f', '#f39cc5', '#b494ff', '#73d8ff',
];

const FALLBACK_PALACES = ['命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫', '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫'];

// A fixed bright-star patch spanning familiar northern/equatorial constellations.
// Coordinates are RA degrees / Dec degrees, projected into a stable atlas-like sky map.
const REAL_STAR_PATCH: RealStar[] = [
  { id: 'alp-ori', name: '参宿四', ra: 88.79, dec: 7.41, mag: 0.42, group: 'Orion' },
  { id: 'bet-ori', name: '参宿七', ra: 78.63, dec: -8.20, mag: 0.18, group: 'Orion' },
  { id: 'gam-ori', name: '参宿五', ra: 81.28, dec: 6.35, mag: 1.64, group: 'Orion' },
  { id: 'del-ori', name: '参宿三', ra: 83.00, dec: -0.30, mag: 2.25, group: 'Orion' },
  { id: 'eps-ori', name: '参宿二', ra: 84.05, dec: -1.20, mag: 1.69, group: 'Orion' },
  { id: 'zet-ori', name: '参宿一', ra: 85.19, dec: -1.94, mag: 1.74, group: 'Orion' },
  { id: 'alp-cma', name: '天狼', ra: 101.29, dec: -16.72, mag: -1.46, group: 'Canis Major' },
  { id: 'alp-cmi', name: '南河三', ra: 114.83, dec: 5.23, mag: 0.38, group: 'Canis Minor' },
  { id: 'alp-tau', name: '毕宿五', ra: 68.98, dec: 16.51, mag: 0.85, group: 'Taurus' },
  { id: 'eta-tau', name: '昴宿六', ra: 56.87, dec: 24.10, mag: 2.87, group: 'Pleiades' },
  { id: 'alp-aur', name: '五车二', ra: 79.17, dec: 45.99, mag: 0.08, group: 'Auriga' },
  { id: 'bet-tau', name: '五车五', ra: 81.57, dec: 28.61, mag: 1.65, group: 'Taurus' },
  { id: 'alp-gem', name: '北河二', ra: 113.65, dec: 31.89, mag: 1.58, group: 'Gemini' },
  { id: 'bet-gem', name: '北河三', ra: 116.33, dec: 28.03, mag: 1.14, group: 'Gemini' },
  { id: 'alp-uma', name: '天枢', ra: 165.93, dec: 61.75, mag: 1.79, group: 'Ursa Major' },
  { id: 'bet-uma', name: '天璇', ra: 165.46, dec: 56.38, mag: 2.37, group: 'Ursa Major' },
  { id: 'gam-uma', name: '天玑', ra: 178.46, dec: 53.69, mag: 2.44, group: 'Ursa Major' },
  { id: 'del-uma', name: '天权', ra: 183.86, dec: 57.03, mag: 3.31, group: 'Ursa Major' },
  { id: 'eps-uma', name: '玉衡', ra: 193.51, dec: 55.96, mag: 1.77, group: 'Ursa Major' },
  { id: 'zet-uma', name: '开阳', ra: 200.98, dec: 54.93, mag: 2.23, group: 'Ursa Major' },
  { id: 'eta-uma', name: '摇光', ra: 206.89, dec: 49.31, mag: 1.86, group: 'Ursa Major' },
  { id: 'alp-lyr', name: '织女', ra: 279.23, dec: 38.78, mag: 0.03, group: 'Lyra' },
  { id: 'alp-aql', name: '河鼓二', ra: 297.70, dec: 8.87, mag: 0.76, group: 'Aquila' },
  { id: 'alp-cyg', name: '天津四', ra: 310.36, dec: 45.28, mag: 1.25, group: 'Cygnus' },
  { id: 'alp-sco', name: '心宿二', ra: 247.35, dec: -26.43, mag: 1.06, group: 'Scorpius' },
  { id: 'alp-vir', name: '角宿一', ra: 201.30, dec: -11.16, mag: 0.97, group: 'Virgo' },
  { id: 'alp-leo', name: '轩辕十四', ra: 152.09, dec: 11.97, mag: 1.35, group: 'Leo' },
  { id: 'bet-leo', name: '五帝座一', ra: 177.27, dec: 14.57, mag: 2.14, group: 'Leo' },
  { id: 'alp-peg', name: '室宿一', ra: 346.19, dec: 15.21, mag: 2.07, group: 'Pegasus' },
  { id: 'alp-psa', name: '北落师门', ra: 344.41, dec: -29.62, mag: 1.16, group: 'Piscis Austrinus' },
  { id: 'alp-ari', name: '娄宿三', ra: 31.79, dec: 23.46, mag: 2.00, group: 'Aries' },
  { id: 'alp-and', name: '壁宿二', ra: 2.10, dec: 29.09, mag: 2.06, group: 'Andromeda' },
];

const STAR_LINKS = [
  ['alp-ori', 'gam-ori'], ['gam-ori', 'del-ori'], ['del-ori', 'eps-ori'], ['eps-ori', 'zet-ori'], ['zet-ori', 'bet-ori'],
  ['alp-uma', 'bet-uma'], ['bet-uma', 'gam-uma'], ['gam-uma', 'del-uma'], ['del-uma', 'eps-uma'], ['eps-uma', 'zet-uma'], ['zet-uma', 'eta-uma'],
  ['alp-lyr', 'alp-aql'], ['alp-aql', 'alp-cyg'], ['alp-cyg', 'alp-lyr'],
  ['alp-gem', 'bet-gem'], ['alp-tau', 'eta-tau'], ['alp-cma', 'alp-cmi'],
];

function normalizePalaces(palaces: Palace[]) {
  return palaces.length ? palaces.slice(0, 12) : FALLBACK_PALACES.map(name => ({ name }));
}

function projectStar(star: RealStar) {
  const raMin = 0;
  const raMax = 360;
  const decMin = -34;
  const decMax = 66;
  const x = 64 + ((star.ra - raMin) / (raMax - raMin)) * 872;
  const y = 520 - ((star.dec - decMin) / (decMax - decMin)) * 430;
  return { x, y };
}

function palaceStarNames(palace: Palace) {
  return [...(palace.main_stars || []), ...(palace.aux_stars || [])].slice(0, 4);
}

function selectedSkyAnchor(palaceIndex: number, starIndex: number) {
  return REAL_STAR_PATCH[(palaceIndex * 3 + starIndex * 5) % REAL_STAR_PATCH.length];
}

export default function ZiweiStarfieldAnimation({ palaces, mingGong, onComplete }: Props) {
  const normalizedPalaces = useMemo(() => normalizePalaces(palaces), [palaces]);
  const projected = useMemo(() => {
    const map = new Map<string, RealStar & { x: number; y: number }>();
    REAL_STAR_PATCH.forEach(star => map.set(star.id, { ...star, ...projectStar(star) }));
    return map;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(onComplete, 10500);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="ziwei-starmap-cinematic ziwei-starmap-cinematic--fixed">
      <svg className="ziwei-starmap-cinematic__svg" viewBox="0 0 1000 620" role="img" aria-label="固定星图推演动画">
        <defs>
          <radialGradient id="fixedChartGlow" cx="50%" cy="50%" r="56%">
            <stop offset="0%" stopColor="#f6df9d" stopOpacity="0.32" />
            <stop offset="44%" stopColor="#79cfff" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#030611" stopOpacity="0" />
          </radialGradient>
          <filter id="fixedStarGlow">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="1000" height="620" className="fixed-sky-bg" />

        {STAR_LINKS.map(([a, b]) => {
          const s1 = projected.get(a);
          const s2 = projected.get(b);
          if (!s1 || !s2) return null;
          return <line key={`${a}-${b}`} className="fixed-constellation-line" x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} />;
        })}

        {Array.from(projected.values()).map(star => {
          const radius = Math.max(1.3, 4.6 - star.mag);
          return (
            <g key={star.id} className="fixed-real-star" style={{ '--star-delay': `${(star.ra % 11) * 0.13}s` } as React.CSSProperties}>
              <circle cx={star.x} cy={star.y} r={radius} />
              {star.mag < 1.1 && <text x={star.x + 9} y={star.y + 4}>{star.name}</text>}
            </g>
          );
        })}

        {normalizedPalaces.map((palace, i) => {
          const color = HOUSE_COLORS[i % HOUSE_COLORS.length];
          const stars = palaceStarNames(palace);
          const labelStar = selectedSkyAnchor(i, 0);
          const labelPoint = projectStar(labelStar);
          const chartAngle = (i * 30 - 90) * Math.PI / 180;
          const chartX = 500 + Math.cos(chartAngle) * 210;
          const chartY = 310 + Math.sin(chartAngle) * 210;
          const labelX = Math.max(74, Math.min(926, labelPoint.x + (i % 2 ? 22 : -22)));
          const labelY = Math.max(42, Math.min(578, labelPoint.y + (i % 3 - 1) * 20));
          return (
            <g key={`${palace.name}-${i}`} className="fixed-palace" style={{ '--palace-color': color, '--palace-index': i } as React.CSSProperties}>
              <circle className="fixed-palace-anchor" cx={labelPoint.x} cy={labelPoint.y} r="18" />
              <text className="fixed-palace-name" x={labelX} y={labelY} textAnchor={i % 2 ? 'start' : 'end'}>{palace.name}</text>
              <text className="fixed-palace-branch" x={labelX} y={labelY + 16} textAnchor={i % 2 ? 'start' : 'end'}>{[palace.tg, palace.dz].filter(Boolean).join('') || labelStar.group}</text>
              {stars.map((starName, j) => {
                const skyStar = selectedSkyAnchor(i, j);
                const sky = projectStar(skyStar);
                const off = (j - 1.5) * 9;
                const fromX = sky.x + off;
                const fromY = sky.y + (j % 2 ? 7 : -7);
                const toX = chartX + (j - 1.5) * 12;
                const toY = chartY + (j % 2 ? 11 : -10);
                return (
                  <g
                    key={`${starName}-${j}`}
                    className="fixed-zodiac-star"
                    style={{
                      '--star-color': color,
                      '--fall-index': i * 4 + j,
                      '--from-x': `${fromX}px`,
                      '--from-y': `${fromY}px`,
                      '--to-x': `${toX}px`,
                      '--to-y': `${toY}px`,
                    } as React.CSSProperties}
                  >
                    <circle cx="0" cy="0" r={j === 0 ? 5.2 : 3.8} />
                    <text x="10" y="4">{starName}</text>
                  </g>
                );
              })}
            </g>
          );
        })}

        <g className="fixed-chart" transform="translate(500 310)">
          <circle className="fixed-chart-glow" r="260" fill="url(#fixedChartGlow)" />
          {[260, 216, 172, 94, 56].map((r, i) => <circle key={r} className={`fixed-chart-ring fixed-chart-ring-${i}`} r={r} />)}
          {Array.from({ length: 12 }, (_, i) => {
            const angle = (i * 30 - 90) * Math.PI / 180;
            return <line key={i} className="fixed-chart-sector" x1={Math.cos(angle) * 56} y1={Math.sin(angle) * 56} x2={Math.cos(angle) * 260} y2={Math.sin(angle) * 260} />;
          })}
          <circle className="fixed-chart-center" r="58" />
          <text className="fixed-chart-center-title" y="-8" textAnchor="middle">命宫</text>
          <text className="fixed-chart-center-sub" y="18" textAnchor="middle">{[mingGong?.tg, mingGong?.dz].filter(Boolean).join('') || '星盘'}</text>
          {mingGong?.shen_gong_dz && <text className="fixed-chart-center-sub" y="40" textAnchor="middle">身宫·{mingGong.shen_gong_dz}</text>}
        </g>
      </svg>

      <div className="ziwei-starmap-cinematic__caption">
        <p>固定星图校准，星曜入宫</p>
        <span>以真实亮星方位为天幕锚点，穷观阵正在映射你的十二宫</span>
      </div>
      <button type="button" className="ziwei-starmap-cinematic__skip" onClick={onComplete}>跳过星图</button>
    </div>
  );
}
