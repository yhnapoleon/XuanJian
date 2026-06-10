import { useEffect, useState, type CSSProperties } from 'react';

type Mode = 'loading' | 'reveal';

interface Pillar {
  name?: string;
  gan?: string;
  zhi?: string;
  shishen?: string;
  zhi_shishen?: string;
}

interface BaziAnimationResult {
  pillars?: Pillar[];
  ri_zhu?: string;
  ri_zhu_wx?: string;
  ri_zhu_yy?: string;
  shengxiao?: string;
  solar_adjusted?: string;
  solar_note?: string;
  wuxing?: Record<string, number>;
}

interface Props {
  mode: Mode;
  result?: BaziAnimationResult;
  onComplete?: () => void;
}

const STEM_ELEMENT: Record<string, string> = {
  甲: 'wood', 乙: 'wood',
  丙: 'fire', 丁: 'fire',
  戊: 'earth', 己: 'earth',
  庚: 'metal', 辛: 'metal',
  壬: 'water', 癸: 'water',
};

const BRANCH_ELEMENT: Record<string, string> = {
  寅: 'wood', 卯: 'wood',
  巳: 'fire', 午: 'fire',
  辰: 'earth', 戌: 'earth', 丑: 'earth', 未: 'earth',
  申: 'metal', 酉: 'metal',
  子: 'water', 亥: 'water',
};

const HIDDEN_STEMS: Record<string, string[]> = {
  子: ['癸'],
  丑: ['己', '癸', '辛'],
  寅: ['甲', '丙', '戊'],
  卯: ['乙'],
  辰: ['戊', '乙', '癸'],
  巳: ['丙', '戊', '庚'],
  午: ['丁', '己'],
  未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'],
  酉: ['辛'],
  戌: ['戊', '辛', '丁'],
  亥: ['壬', '甲'],
};

const PLACEHOLDER_PILLARS: Pillar[] = [
  { name: '年柱', gan: '天', zhi: '岁', shishen: '祖气' },
  { name: '月柱', gan: '月', zhi: '令', shishen: '节气' },
  { name: '日柱', gan: '日', zhi: '主', shishen: '归元' },
  { name: '时柱', gan: '时', zhi: '辰', shishen: '余绪' },
];

const PILLAR_MEANINGS = ['根基、家世、外缘', '时令、格局、气候', '日主、本我', '后势、子息、归处'];

const PHRASES = [
  '校准节令，推定月令…',
  '四柱落位，天干地支分明…',
  '日主归元，五行气机流转…',
  '命局成形，格局入阵…',
];

const WUXING_ITEMS = [
  { key: '木', element: 'wood', color: '#53d692', soft: 'rgba(83, 214, 146, 0.34)' },
  { key: '火', element: 'fire', color: '#ff725f', soft: 'rgba(255, 114, 95, 0.32)' },
  { key: '土', element: 'earth', color: '#d9ad61', soft: 'rgba(217, 173, 97, 0.34)' },
  { key: '金', element: 'metal', color: '#e8ecd9', soft: 'rgba(232, 236, 217, 0.28)' },
  { key: '水', element: 'water', color: '#66a6ff', soft: 'rgba(102, 166, 255, 0.32)' },
];

function pillarElement(pillar: Pillar) {
  return STEM_ELEMENT[pillar.gan || ''] || BRANCH_ELEMENT[pillar.zhi || ''] || 'earth';
}

function displayName(pillar: Pillar, index: number) {
  if (pillar.name) return pillar.name;
  return ['年柱', '月柱', '日柱', '时柱'][index] || '四柱';
}

export default function BaziPillarAnimation({ mode, result, onComplete }: Props) {
  const pillars = (result?.pillars?.length ? result.pillars : PLACEHOLDER_PILLARS).slice(0, 4);
  const wuxing = result?.wuxing || {};
  const wuxingValues = WUXING_ITEMS.map(({ key }) => {
    const raw = Number(wuxing[key] || 0);
    return Math.max(1, raw);
  });
  const wuxingMax = Math.max(3, ...wuxingValues);
  const isReveal = mode === 'reveal';
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    if (!isReveal || !onComplete) return;
    const timer = window.setTimeout(onComplete, 8600);
    return () => window.clearTimeout(timer);
  }, [isReveal, onComplete]);

  useEffect(() => {
    const timer = window.setInterval(() => setPhraseIndex((prev) => (prev + 1) % PHRASES.length), 1900);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className={`bazi-ritual bazi-ritual--${mode}`}>
      <div className="bazi-almanac-sky" aria-hidden="true">
        <span className="bazi-almanac-sky__grid" />
        <span className="bazi-almanac-sky__season bazi-almanac-sky__season--spring">春分</span>
        <span className="bazi-almanac-sky__season bazi-almanac-sky__season--summer">夏至</span>
        <span className="bazi-almanac-sky__season bazi-almanac-sky__season--autumn">秋分</span>
        <span className="bazi-almanac-sky__season bazi-almanac-sky__season--winter">冬至</span>
      </div>

      <div className="bazi-ritual__qi" aria-hidden="true">
        {['wood', 'fire', 'earth', 'metal', 'water'].map((element, i) => (
          <span
            key={element}
            className={`bazi-qi bazi-qi--${element}`}
            style={{ '--qi-index': i, '--qi-rotate': `${i * 28}deg` } as CSSProperties}
          />
        ))}
      </div>

      <div className="bazi-calendar" aria-hidden="true">
        <span className="bazi-calendar__grid" />
        <span className="bazi-calendar__ring bazi-calendar__ring--outer" />
        <span className="bazi-calendar__ring bazi-calendar__ring--inner" />
        <span className="bazi-calendar__axis bazi-calendar__axis--h" />
        <span className="bazi-calendar__axis bazi-calendar__axis--v" />
        <span className="bazi-calendar__stem-ring">甲乙丙丁戊己庚辛壬癸</span>
        <span className="bazi-calendar__branch-ring">子丑寅卯辰巳午未申酉戌亥</span>
      </div>

      <div className="bazi-light-columns" aria-hidden="true">
        {pillars.map((pillar, index) => (
          <span
            key={`beam-${index}`}
            className={`bazi-light-column bazi-light-column--${pillarElement(pillar)}`}
            style={{ '--pillar-index': index } as CSSProperties}
          />
        ))}
      </div>

      <div className="bazi-flow-field" aria-hidden="true">
        {pillars.map((pillar, pillarIndex) => (
          <div
            key={`column-mist-${displayName(pillar, pillarIndex)}`}
            className="bazi-column-mist"
            style={{ '--pillar-index': pillarIndex } as CSSProperties}
          >
            <svg className="bazi-flow-svg" viewBox="0 0 120 260" preserveAspectRatio="none">
              <defs>
                <filter id={`bazi-flow-blur-${pillarIndex}`} x="-35%" y="-25%" width="170%" height="150%">
                  <feGaussianBlur stdDeviation="8" />
                </filter>
                <filter id={`bazi-flow-glow-${pillarIndex}`} x="-35%" y="-25%" width="170%" height="150%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {WUXING_ITEMS.map((item, index) => {
                const value = Math.max(1, Number(wuxing[item.key] || 0));
                const strength = isReveal ? value / wuxingMax : 0.48 + index * 0.04;
                const smokeOpacity = Math.max(0.06, Math.min(0.22, strength * 0.2));
                const coreOpacity = Math.max(0.05, Math.min(0.18, strength * 0.16));
                const smokeWidth = 9 + Math.round(strength * 13);
                const coreWidth = 1.2 + strength * 1.8;
                const y = 35 + index * 43 + (pillarIndex % 2 ? 6 : 0);
                const path = `M 20 ${y} C 48 ${y - 22}, 72 ${y + 18}, 100 ${y - 4}`;
                const path2 = `M 16 ${y + 16} C 42 ${y + 34}, 74 ${y - 18}, 106 ${y + 12}`;
                return (
                  <g
                    key={`column-flow-${pillarIndex}-${item.key}`}
                    className="bazi-flow-svg__group"
                    style={{
                      '--flow-index': index + pillarIndex,
                      '--flow-opacity': smokeOpacity,
                      '--flow-core-opacity': coreOpacity,
                    } as CSSProperties}
                  >
                    <path className="bazi-flow-svg__smoke" d={path} stroke={item.color} strokeWidth={smokeWidth} filter={`url(#bazi-flow-blur-${pillarIndex})`} />
                    <path className="bazi-flow-svg__smoke bazi-flow-svg__smoke--second" d={path2} stroke={item.color} strokeWidth={Math.max(7, smokeWidth - 5)} filter={`url(#bazi-flow-blur-${pillarIndex})`} />
                    <path className="bazi-flow-svg__core" d={path} stroke={item.color} strokeWidth={coreWidth} filter={`url(#bazi-flow-glow-${pillarIndex})`} />
                  </g>
                );
              })}
            </svg>
          </div>
        ))}
      </div>

      <div className="bazi-pillars" aria-label={isReveal ? '八字四柱' : '八字排盘中'}>
        {pillars.map((pillar, index) => {
          const element = pillarElement(pillar);
          const isDayPillar = displayName(pillar, index).includes('日') || index === 2;
          return (
            <article
              key={`${displayName(pillar, index)}-${index}`}
              className={`bazi-pillar bazi-pillar--${element} ${isDayPillar ? 'is-day-master' : ''}`}
              style={{ '--pillar-index': index } as CSSProperties}
            >
              <span className="bazi-pillar__name">{displayName(pillar, index)}</span>
              <span className="bazi-pillar__meaning">{PILLAR_MEANINGS[index]}</span>
              <strong className="bazi-pillar__pair">{pillar.gan || '天'}{pillar.zhi || '地'}</strong>
              <strong className="bazi-pillar__gan">{pillar.gan || '天'}</strong>
              <strong className="bazi-pillar__zhi">{pillar.zhi || '地'}</strong>
              <span className="bazi-pillar__hidden">
                {(HIDDEN_STEMS[pillar.zhi || ''] || ['藏', '干']).map((stem) => <i key={stem}>{stem}</i>)}
              </span>
              <span className="bazi-pillar__shishen">{pillar.shishen || pillar.zhi_shishen || '气机'}</span>
            </article>
          );
        })}
      </div>

      {isReveal && (
        <div className="bazi-day-master-seal" aria-hidden="true">
          <strong>{pillars[2]?.gan || result?.ri_zhu?.slice(0, 1) || '日'}</strong>
          <span>日主归位</span>
          <i>{result?.ri_zhu_wx || '五行'}{result?.ri_zhu_yy || ''}</i>
        </div>
      )}

      {isReveal && (
        <div className="bazi-relation-orbit" aria-hidden="true">
          {pillars.map((pillar, index) => (
            <span
              key={`relation-${index}`}
              className="bazi-relation-orbit__item"
              style={{
                '--relation-index': index,
                '--relation-angle': `${index * 90 - 34}deg`,
                '--relation-angle-reverse': `${index * -90 + 34}deg`,
              } as CSSProperties}
            >
              {pillar.shishen || pillar.zhi_shishen || ['年缘', '月令', '日元', '时势'][index]}
            </span>
          ))}
        </div>
      )}

      <div className="bazi-ritual__caption">
        {isReveal ? (
          <>
            <p>{PHRASES[phraseIndex]}</p>
            <span>
              日主{result?.ri_zhu || pillars[2]?.gan || ''}{result?.ri_zhu_wx ? ` · ${result.ri_zhu_wx}${result.ri_zhu_yy || ''}` : ''}
              {result?.shengxiao ? ` · 属${result.shengxiao}` : ''}
            </span>
          </>
        ) : (
          <>
            <p>{PHRASES[phraseIndex]}</p>
            <span>穷观阵正在换算真太阳时与节令交界</span>
          </>
        )}
      </div>

      {isReveal && (
        <div className="bazi-wuxing-meter" aria-label="五行分布">
          <svg className="bazi-meter-svg" viewBox="0 0 178 112" role="img" aria-label="木火土金水五行柱状">
            {WUXING_ITEMS.map((item, index) => {
              const value = Math.max(1, Number(wuxing[item.key] || 0));
              const height = Math.max(26, Math.round((value / wuxingMax) * 76));
              const x = 18 + index * 32;
              const y = 84 - height;
              return (
                <g key={`meter-${item.key}`}>
                  <rect
                    className="bazi-meter-svg__glow"
                    x={x - 3}
                    y={y - 3}
                    width="17"
                    height={height + 6}
                    rx="8.5"
                    fill={item.color}
                    style={{ '--meter-index': index } as CSSProperties}
                  />
                  <rect
                    className="bazi-meter-svg__bar"
                    x={x}
                    y={y}
                    width="11"
                    height={height}
                    rx="5.5"
                    fill={item.color}
                    style={{ '--meter-index': index } as CSSProperties}
                  />
                  <text x={x + 5.5} y="105" textAnchor="middle">{item.key}</text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {isReveal && (
        <button className="bazi-ritual__skip" onClick={onComplete}>
          跳过
        </button>
      )}
    </div>
  );
}
