import { useEffect, useState } from 'react';
import QiongguanArray from './QiongguanArray';

type Mood = 'idle' | 'listening' | 'thinking' | 'summoning';

interface Props {
  mood: Mood;
  method?: string | null;
  hasProfile?: boolean;
  castCount?: number;
  bubbleText?: string;
}

const MOOD_TEXT: Record<Mood, string> = {
  idle: '闲坐听风',
  listening: '静候来问',
  thinking: '凝神观象',
  summoning: '穷观阵启',
};

const METHOD_POSES: Record<string, string> = {
  meihua: '/assets/yaoguang/poses/cast-meihua.png',
  liuyao: '/assets/yaoguang/poses/cast-liuyao.png',
  bazi: '/assets/yaoguang/poses/cast-bazi.png',
  lingqian: '/assets/yaoguang/poses/cast-lingqian.png',
  ziwei: '/assets/yaoguang/poses/cast-ziwei.png',
};

const DAILY_POSES = [
  '/assets/yaoguang/poses/daily-tea.png',
  '/assets/yaoguang/poses/daily-snack.png',
  '/assets/yaoguang/poses/daily-scroll.png',
];

const DAILY_ROTATE_MS = 5 * 60 * 1000;
const IDLE_LINE_ROTATE_MS = 60 * 1000;

const DAILY_LINES = [
  '这茶火候刚好，入口先清，回甘才慢慢来。问卦也是这个理。',
  '木屋清净，风声比人声可靠些。你慢慢想，爻老板不催。',
  '点心太甜会乱心神，不过偶尔乱一乱，也不坏。',
  '玉阙旧事说来很长。等你这盏茶凉一半，我挑一段有趣的讲。',
  '命数不是锁，是路标。看见了，才好绕开石头。',
  '今日阵盘很安静，适合问些真正放在心上的事。',
  '茶盏里的涟漪有时比星盘还诚实，至少它不装深沉。',
  '你若只是想闲聊，也可以。爻老板今日不收卦金。',
  '风从窗缝里进来，像一支没写完的签。',
  '有些答案不必马上追，先让心事坐一会儿。',
  '这块糕点不错，甜得有分寸。人做决定也该如此。',
  '旧卷里常说天机难测，我倒觉得，人心更难。',
  '阵盘不响的时候，最适合听故事。',
  '我见过不少胜负，最后能记住的，反而是人怎么收场。',
  '若要问前路，先问自己舍不舍得动身。',
  '今夜月色清，适合把乱线慢慢理开。',
  '别把命数想得太威严。它有时也会打盹。',
  '你看那盏茶，沉下去的叶子，也曾在水面打过转。',
];

const METHOD_LINES: Record<string, string[]> = {
  meihua: [
    '梅花取象，数起于心。先看体用，再看动静。',
    '一念入数，万象皆可成卦。别急，让花影先落定。',
    '象在眼前，意在象外。梅花最会藏后半句。',
    '动爻一出，整盘气机就有了方向。',
  ],
  liuyao: [
    '六爻既成，世应先分，六亲再落。铜钱可比人诚实。',
    '动爻已起，纳甲入位。爻老板替你把线头理一理。',
    '看世爻，也看应爻。人和事，总要隔着一条线说话。',
    '六亲落位后，谁用力，谁虚张声势，就都藏不住了。',
  ],
  bazi: [
    '四柱排开，先辨日主旺衰，再看寒暖燥湿。',
    '天干透意，地支藏情。命盘里的话，往往不爱直说。',
    '日主是轴，十神是势。先别急着问好坏。',
    '调候比强弱更细，冷暖不对，才华也会打喷嚏。',
  ],
  ziwei: [
    '十二宫轮转，命身先定。星曜各归其位，故事才开场。',
    '四化飞临，吉凶有迹。别眨眼，星盘要说话了。',
    '主星定调，辅曜添笔。一个宫位，可不止一句话。',
    '命宫看人，迁移看路。星盘最爱把路写得弯弯绕绕。',
  ],
  lingqian: [
    '签不替人决定，只替心事开一扇窗。',
    '签筒轻响，辞意未明。先别急着求好坏。',
    '签辞短，心事长。要读进去，不能只读字面。',
    '抽签问的是此刻的心，不是把未来钉在纸上。',
  ],
};

function getPoseConfig(mood: Mood, method?: string | null, dailyIndex = 0) {
  if ((mood === 'summoning' || mood === 'thinking') && method) {
    return {
      key: `cast-${method}`,
      src: METHOD_POSES[method] || '/assets/yaoguang/poses/casting-qiongguan.png',
    };
  }
  if (mood === 'summoning' || mood === 'thinking') {
    return { key: 'casting-qiongguan', src: '/assets/yaoguang/poses/casting-qiongguan.png' };
  }
  if (mood === 'listening') {
    return { key: 'daily-scroll', src: '/assets/yaoguang/poses/daily-scroll.png' };
  }
  const key = ['daily-tea', 'daily-snack', 'daily-scroll'][dailyIndex % DAILY_POSES.length];
  return { key, src: DAILY_POSES[dailyIndex % DAILY_POSES.length] };
}

function getMethodLine(method?: string | null, index = 0) {
  if (!method) return '……';
  const lines = METHOD_LINES[method] || ['穷观阵已启，且看气机如何转。'];
  return lines[index % lines.length];
}

export default function YaoguangStage({ mood, method, hasProfile, castCount = 0, bubbleText }: Props) {
  const active = mood === 'thinking' || mood === 'summoning';
  const [dailyIndex, setDailyIndex] = useState(() => Math.floor(Date.now() / DAILY_ROTATE_MS));
  const [idleLineIndex, setIdleLineIndex] = useState(() => Math.floor(Math.random() * DAILY_LINES.length));
  const pose = getPoseConfig(mood, method, dailyIndex);
  const displayedBubble =
    bubbleText ||
    (active ? getMethodLine(method, idleLineIndex) : DAILY_LINES[idleLineIndex % DAILY_LINES.length]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDailyIndex(Math.floor(Date.now() / DAILY_ROTATE_MS));
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIdleLineIndex(prev => {
        if (DAILY_LINES.length <= 1) return 0;
        let next = Math.floor(Math.random() * DAILY_LINES.length);
        if (next === prev) next = (next + 1) % DAILY_LINES.length;
        return next;
      });
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <aside className={`yaoguang-stage mood-${mood} pose-${pose.key}`}>
      <div className="yaoguang-stage__ambient" />
      <div className={`yaoguang-stage__array ${active ? 'is-visible' : ''}`}>
        <QiongguanArray active={active} method={method} />
      </div>
      <div key={pose.src} className="yaoguang-stage__figure-shell">
        <img
          src={pose.src}
          alt="爻光"
          className="yaoguang-stage__figure"
        />
      </div>
      <div key={displayedBubble} className={`yaoguang-stage__bubble ${active ? 'is-active' : ''}`}>
        {displayedBubble}
      </div>
      <div className="yaoguang-stage__desk" />
      <div className="yaoguang-stage__status">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-gold/45">YAO GUANG</p>
          <h2 className="text-gold text-lg font-bold">爻光 · 戎韬将军</h2>
          <p className="text-paper/55 text-xs mt-1">{MOOD_TEXT[mood]} · {hasProfile ? '档案入阵' : '穷观阵待建档'}</p>
        </div>
        <div className="yaoguang-stage__sigil">
          <QiongguanArray active={active} compact method={method} />
          <span>{castCount}</span>
        </div>
      </div>
    </aside>
  );
}
