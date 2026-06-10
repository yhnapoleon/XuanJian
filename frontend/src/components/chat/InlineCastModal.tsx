import { useState, useEffect, useRef, useCallback } from 'react';
import { useDivination } from '../../hooks/useDivination';
import BaziInput from '../divination/BaziInput';
import LocationPicker from '../divination/LocationPicker';
import AncientCoin from '../divination/AncientCoin';
import CastResultCard from './CastResultCard';
import ZiweiAstroChart from '../divination/ZiweiAstroChart';
import ZiweiStarfieldAnimation from '../divination/ZiweiStarfieldAnimation';
import BaziPillarAnimation from '../divination/BaziPillarAnimation';
import HexagramCast from '../divination/HexagramCast';
import LingqianDraw from '../divination/LingqianDraw';
import { useChatStore } from '../../stores/chatStore';
import { getXingyao } from '../../services/api';

interface Props {
  method: string;
  birthData?: { year: number; month: number; day: number; hour: number; minute: number; gender: number; lon: number; lat: number; locationName: string };
  prefill?: { question?: string; school?: string | null };
  onCast: (result: any, method: string) => void;
  onCancel: () => void;
}

type Phase = 'input' | 'animating' | 'bazi-reveal' | 'starfield' | 'astro' | 'done' | 'error';
type LiuyaoPreviewLine = { value: number; coins: number[] };

const LIUYAO_LINE_INFO: Record<number, { name: string; desc: string; mark: string }> = {
  6: { name: '老阴', desc: '动爻，变少阳', mark: '×' },
  7: { name: '少阳', desc: '静爻', mark: '' },
  8: { name: '少阴', desc: '静爻', mark: '' },
  9: { name: '老阳', desc: '动爻，变少阴', mark: '○' },
};

const MIN_ANIMATION_MS: Record<string, number> = {
  meihua: 5200,
  liuyao: 5200,
  bazi: 7200,
  ziwei: 7200,
  lingqian: 3600,
};

function coinsToLiuyaoValue(coins: number[]) {
  const yangCount = coins.reduce((sum, coin) => sum + coin, 0);
  return yangCount === 0 ? 6 : yangCount === 1 ? 7 : yangCount === 2 ? 8 : 9;
}

export default function InlineCastModal({ method, birthData, prefill, onCast, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('input');
  const [xingyaoMap, setXingyaoMap] = useState<Record<string, any> | null>(null);

  // 输入状态（原来散落各处的 state 归并）
  const [subMethod, setSubMethod] = useState('random');
  const [numbers, setNumbers] = useState({ num1: 1, num2: 2, num3: 3 });
  const [location, setLocation] = useState({ lon: 116.40, lat: 39.90, name: '北京' });
  const [showPicker, setShowPicker] = useState(false);
  const [ziweiSchool, setZiweiSchool] = useState('zhongzhou');
  const [tosses, setTosses] = useState(0);
  const [liuyaoPreviewLines, setLiuyaoPreviewLines] = useState<LiuyaoPreviewLine[]>([]);
  const [castResult, setCastResult] = useState<any>(null);
  const [castError, setCastError] = useState('');
  const [lingqianNo, setLingqianNo] = useState<number | null>(null);
  const castInFlightRef = useRef(false);

  // bazi/ziwei 输入
  const [ziweiData, setZiweiData] = useState({ year: 1990, month: 6, day: 15, hour: 12, minute: 0, gender: 1 });
  const [baziData, setBaziData] = useState<Record<string, number>>({});

  const { addCastHistory } = useChatStore();
  const { cast } = useDivination();

  const waitForAnimationFloor = useCallback(async (startedAt: number, castMethod = method) => {
    const floor = MIN_ANIMATION_MS[castMethod] || 3600;
    const elapsed = Date.now() - startedAt;
    if (elapsed < floor) {
      await new Promise(r => setTimeout(r, floor - elapsed));
    }
  }, [method]);

  const runCastWithAnimationFloor = useCallback(async (
    castMethod: string,
    request: () => Promise<any>,
    startedAt = Date.now(),
  ) => {
    const result = await request().then(
      (data) => ({ ok: true as const, data }),
      (error) => ({ ok: false as const, error }),
    );
    await waitForAnimationFloor(startedAt, castMethod);
    if (!result.ok) {
      throw result.error;
    }
    return result.data;
  }, [waitForAnimationFloor]);

  useEffect(() => {
    if (method === 'ziwei' && prefill?.school) {
      setZiweiSchool(prefill.school);
    }
  }, [method, prefill?.school]);

  // ════════════════════════════════════════
  //  自动预填出生数据
  // ════════════════════════════════════════
  useEffect(() => {
    if (birthData && (method === 'ziwei' || method === 'bazi')) {
      const d = {
        year: birthData.year, month: birthData.month, day: birthData.day,
        hour: birthData.hour, minute: birthData.minute || 0,
        gender: birthData.gender ?? 1,
      };
      setZiweiData(d);
      setBaziData(d);
      setLocation({ lon: birthData.lon, lat: birthData.lat, name: birthData.locationName || '未知' });
    }
  }, [method, !!birthData]);

  //  自动起卦（有出生数据时）
  const autoCastRan = useRef(false);
  useEffect(() => {
    if (!birthData || phase !== 'input' || autoCastRan.current) return;
    autoCastRan.current = true;
    const timer = setTimeout(() => {
      method === 'bazi' ? doCastBazi() : method === 'ziwei' ? doCastZiwei() : null;
    }, 600);
    return () => clearTimeout(timer);
  }, [method, !!birthData, phase]);

  // ════════════════════════════════════════
  //  统一起卦逻辑（通过 useDivination hook）
  // ════════════════════════════════════════

  const doCast = async (params: Record<string, any>, sub_method?: string) => {
    if (phase !== 'input' || castInFlightRef.current) return;
    castInFlightRef.current = true;
    setCastError('');
    setPhase('animating');
    try {
      const castStartedAt = Date.now();
      const mergedParams = { ...params };
      if (prefill?.question && !mergedParams.question) mergedParams.question = prefill.question;
      const data = await runCastWithAnimationFloor(method, () => cast({
          method,
          sub_method: sub_method || 'random',
          params: mergedParams,
        }), castStartedAt);
      FinishCast(data);
    } catch (error: any) {
      castInFlightRef.current = false;
      setCastError(error?.message || '请确认后台服务已启动后重试');
      setPhase('error');
    }
  };

  const FinishCast = (data: any) => {
    castInFlightRef.current = false;
    setCastResult(data);
    const hx = data.hexagram || data;
    const label =
      method === 'meihua' ? (hx.ben_gua?.name || '卦') :
      method === 'liuyao' ? (hx.ben_gua?.name || '卦') :
      method === 'bazi' ? `日主${hx.pillars?.[2]?.gan || ''}${hx.pillars?.[2]?.zhi || ''}·${hx.ri_zhu_wx || ''}` :
      method === 'ziwei' ? `命宫${hx.ming_gong?.tg || ''}${hx.ming_gong?.dz || ''}` :
      method === 'lingqian' ? (hx.name || '签') : '卦';

    addCastHistory({
      id: `cast_${data.session_id || Date.now()}`,
      dbId: data.session_id, method,
      label,
      result: data,
      timestamp: data.created_timestamp || Date.now(),
      targetDate: data.target_date,
      targetStart: data.target_start,
      targetEnd: data.target_end,
    });

    // 紫微斗数额外获取星曜解释，进入星图阶段
    if (method === 'ziwei') {
      getXingyao().then(xd => { if (xd.ok) setXingyaoMap(xd.stars); }).catch(() => {});
      setPhase('starfield');
    } else if (method === 'bazi') {
      setPhase('bazi-reveal');
    } else {
      setPhase('done');
    }
  };

  // ════════════════════════════════════════
  //  各占卜法参数构建
  // ════════════════════════════════════════

  const castMeihua = () => {
    const params: Record<string, any> = {};
    if (subMethod === 'number') {
      params.num1 = numbers.num1; params.num2 = numbers.num2; params.num3 = numbers.num3;
    } else if (subMethod === 'time') {
      const now = new Date();
      params.num1 = now.getFullYear();
      params.num2 = now.getMonth() + 1;
      params.num3 = now.getDate();
      setNumbers({ num1: params.num1, num2: params.num2, num3: params.num3 });
    } else {
      params.num1 = Math.floor(Math.random() * 999) + 1;
      params.num2 = Math.floor(Math.random() * 999) + 1;
      params.num3 = Math.floor(Math.random() * 999) + 1;
      setNumbers({ num1: params.num1, num2: params.num2, num3: params.num3 });
    }
    doCast(params, subMethod);
  };

  const castLingqian = (qian_no?: number) => {
    setLingqianNo(qian_no || null);
    doCast({ qian_no });
  };

  const castLiuyao = async () => {
    if (phase !== 'input' || castInFlightRef.current) return;
    castInFlightRef.current = true;
    setCastError('');
    setPhase('animating');
    const castStartedAt = Date.now();
    const coinValues: number[] = [];
    setLiuyaoPreviewLines([]);
    setTosses(0);

    const tiangan = '甲乙丙丁戊己庚辛壬癸';
    const dizhi = '子丑寅卯辰巳午未申酉戌亥';
    const now = new Date();

    for (let i = 0; i < 6; i++) {
      await new Promise(r => setTimeout(r, 700));
      const coins = [0, 1, 2].map(() => (Math.random() > 0.5 ? 1 : 0));
      const value = coinsToLiuyaoValue(coins);
      coinValues.push(value);
      setLiuyaoPreviewLines(prev => [...prev, { value, coins }]);
      setTosses(i + 1);
    }

    try {
      const data = await runCastWithAnimationFloor('liuyao', () => cast({
        method: 'liuyao',
        params: {
          coin_values: coinValues,
          ri_gan: tiangan[now.getDay() % 10],
          ri_zhi: dizhi[now.getHours() % 12],
          yue_zhi: dizhi[now.getMonth()],
          gender: 1, question: prefill?.question || '',
        },
      }), castStartedAt);
      FinishCast(data);
    } catch (error: any) {
      castInFlightRef.current = false;
      setCastError(error?.message || '请确认后台服务已启动后重试');
      setPhase('error');
    }
  };

  const castBazi = async () => {
    if (phase !== 'input' || castInFlightRef.current) return;
    castInFlightRef.current = true;
    setCastError('');
    setPhase('animating');
    const castStartedAt = Date.now();
    const bd = baziData;
    const y = bd.year || 2000, m = bd.month || 1, d = bd.day || 1;
    try {
      const data = await runCastWithAnimationFloor('bazi', () => cast({
        method: 'bazi',
        params: {
          year: y, month: m, day: d,
          hour: bd.hour || 12, minute: bd.minute || 0,
          gender: bd.gender ?? 1, lon: location.lon,
        },
        target_date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      }), castStartedAt);
      FinishCast(data);
    } catch (error: any) {
      castInFlightRef.current = false;
      setCastError(error?.message || '请确认后台服务已启动后重试');
      setPhase('error');
    }
  };

  const doCastBazi = castBazi;

  const castZiwei = async () => {
    if (phase !== 'input' || castInFlightRef.current) return;
    castInFlightRef.current = true;
    setCastError('');
    setPhase('animating');
    const castStartedAt = Date.now();
    const zd = ziweiData;
    const y = zd.year || 1990, m = zd.month || 6, d = zd.day || 15;
    try {
      const data = await runCastWithAnimationFloor('ziwei', () => cast({
        method: 'ziwei',
        params: {
          year: y, month: m, day: d,
          hour: zd.hour || 12, minute: zd.minute || 0,
          gender: zd.gender ?? 1, lon: location.lon,
          school: ziweiSchool,
        },
        target_date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      }), castStartedAt);
      FinishCast(data);
    } catch (error: any) {
      castInFlightRef.current = false;
      setCastError(error?.message || '请确认后台服务已启动后重试');
      setPhase('error');
    }
  };

  const doCastZiwei = castZiwei;

  const handleZiweiStarfieldComplete = useCallback(() => {
    setPhase('astro');
  }, []);

  const handleBaziRevealComplete = useCallback(() => {
    setPhase('done');
  }, []);

  const handleZiweiContinue = useCallback(() => {
    if (!castResult) return;
    setPhase('done');
    onCast?.(castResult, method);
  }, [castResult, method, onCast]);

  // ════════════════════════════════════════
  //  渲染
  // ════════════════════════════════════════

  if (phase === 'starfield' && castResult && method === 'ziwei') {
    const h = castResult.hexagram || castResult;
    return (
      <div className="mt-3">
        <ZiweiStarfieldAnimation
          palaces={h.palaces || []}
          mingGong={h.ming_gong || {}}
          onComplete={handleZiweiStarfieldComplete}
        />
      </div>
    );
  }

  // 紫微星图阶段
  if (phase === 'astro' && castResult && method === 'ziwei') {
    const h = castResult.hexagram || castResult;
    return (
      <div className="mt-3 animate-fadeIn">
        <ZiweiAstroChart
          palaces={h.palaces || []} mingGong={h.ming_gong || {}}
          sihua={h.sihua || {}} xingyaoMap={xingyaoMap || {}}
          onContinue={handleZiweiContinue}
          onCancel={onCancel}
        />
      </div>
    );
  }

  if (phase === 'bazi-reveal' && castResult && method === 'bazi') {
    return (
      <div className="mt-3">
        <BaziPillarAnimation
          mode="reveal"
          result={castResult.hexagram || castResult}
          onComplete={handleBaziRevealComplete}
        />
      </div>
    );
  }

  // 动画阶段
  if (phase === 'animating') {
    if (method === 'ziwei') {
      return (
        <div className="mt-3">
          <div className="ziwei-starmap-loading">
            <div className="ziwei-starmap-loading__stars" />
            <div className="ziwei-starmap-loading__rings">
              <span />
              <span />
              <span />
            </div>
            <div className="ziwei-starmap-loading__text">
              <p>校准星历，推演十二宫位…</p>
              <span>穷观阵正在等待星曜归位</span>
            </div>
          </div>
        </div>
      );
    }
    if (method === 'bazi') {
      return (
        <div className="mt-3">
          <BaziPillarAnimation mode="loading" />
        </div>
      );
    }
    if (method === 'meihua') {
      return (
        <div className="mt-3">
          <HexagramCast
            casting
            method="meihua"
            subMethod={subMethod as any}
            params={numbers}
            compact
          />
        </div>
      );
    }
    if (method === 'lingqian') {
      return (
        <div className="mt-3 rounded-2xl border border-amber-300/20 bg-[radial-gradient(circle_at_50%_8%,rgba(245,191,94,0.16),transparent_34%),linear-gradient(180deg,rgba(19,16,28,0.96),rgba(8,9,18,0.98))] p-5 text-center">
          <div className="mx-auto flex h-24 w-16 items-center justify-center rounded-b-2xl rounded-t-sm border border-amber-200/35 bg-[linear-gradient(180deg,#d9b96d,#8a5a30)] shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
            <div className="writing-vertical text-sm font-bold text-[#2b1b12]">
              {lingqianNo ? `第${lingqianNo}签` : '灵签'}
            </div>
          </div>
          <p className="mt-4 text-sm font-bold text-gold/80 animate-pulse">签已出筒，正在取辞...</p>
          <p className="mt-1 text-xs text-paper/30">穷观阵正在按签号翻取卦辞爻辞</p>
        </div>
      );
    }
    if (method === 'liuyao') {
      return (
        <div className="mt-3 p-4 bg-[#111827] border border-gold/25 rounded-2xl text-center overflow-hidden">
          <div className="rounded-xl border border-gold/10 bg-[radial-gradient(circle_at_50%_18%,rgba(201,169,110,0.14),transparent_30%),linear-gradient(180deg,rgba(8,12,24,0.92),rgba(8,8,18,0.98))] p-4 space-y-4">
            <div className="flex justify-center gap-3 py-2">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className={`relative inline-grid h-12 w-12 place-items-center rounded-full border shadow-[0_0_22px_rgba(201,169,110,0.18)] ${
                    liuyaoPreviewLines[tosses - 1]?.coins[i]
                      ? 'border-gold/55 bg-gold/15 text-gold'
                      : 'border-cyan-200/30 bg-cyan-200/10 text-cyan-100'
                  } ${tosses < 6 ? 'animate-[coinSpin_0.7s_ease-out_infinite]' : ''}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <AncientCoin size={28} className="absolute opacity-35" />
                  <span className="relative text-xs font-bold">{liuyaoPreviewLines[tosses - 1]?.coins[i] ? '阳' : '阴'}</span>
                </span>
              ))}
            </div>

            <div className="mx-auto min-h-[72px] max-w-[420px] rounded-lg border border-gold/10 bg-black/20 px-3 py-2">
              {liuyaoPreviewLines.length > 0 && (
                <p className="mx-auto max-w-[360px] text-xs leading-relaxed text-paper/55">
                  {(() => {
                    const latest = liuyaoPreviewLines[liuyaoPreviewLines.length - 1];
                    const info = LIUYAO_LINE_INFO[latest.value];
                    const yangCount = latest.coins.reduce((sum, coin) => sum + coin, 0);
                    return `本次成爻：${latest.coins.map(c => c ? '阳面' : '阴面').join(' / ')}，${yangCount}阳${3 - yangCount}阴，得${info.name}（${latest.value}）${info.desc}`;
                  })()}
                </p>
              )}
              <p className="mt-1 text-gold/75 text-sm">
                {tosses < 6 ? `第 ${tosses + 1} 爻落定中…` : '六爻已成，正在装卦…'}
              </p>
              <p className="text-paper/25 text-xs mt-1">已摇 {tosses} / 6 爻</p>
            </div>

            <div className="mx-auto w-full max-w-[360px] rounded-lg border border-paper/5 bg-black/15 px-3 py-3">
              <div className="flex flex-col-reverse gap-2">
                {liuyaoPreviewLines.map((line, i) => {
                  const isYang = line.value === 7 || line.value === 9;
                  const info = LIUYAO_LINE_INFO[line.value];
                  return (
                    <div key={`${i}-${line.value}`} className="grid grid-cols-[36px_1fr_22px] items-center gap-2 animate-yao-appear">
                      <span className="text-xs text-paper/35">{['初','二','三','四','五','上'][i]}爻</span>
                      <span className="flex items-center gap-4">
                        {isYang ? (
                          <span className="h-2.5 flex-1 rounded-full bg-gold" />
                        ) : (
                          <>
                            <span className="h-2.5 flex-1 rounded-full bg-paper/45" />
                            <span className="w-5 shrink-0" />
                            <span className="h-2.5 flex-1 rounded-full bg-paper/45" />
                          </>
                        )}
                      </span>
                      <span className="text-xs text-amber-300">{info.mark}</span>
                    </div>
                  );
                })}
                {Array.from({ length: 6 - liuyaoPreviewLines.length }).map((_, i) => (
                  <div key={`pending-${i}`} className="grid grid-cols-[36px_1fr_22px] items-center gap-2 text-paper/14">
                    <span className="text-xs">{['上','五','四','三','二','初'][i]}爻</span>
                    <span className="h-2.5 rounded-full border border-dashed border-paper/10" />
                    <span />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }
    const PHRASES = ['铜钱翻转，天机暗藏…', '卦爻交错，穷观运转…', '万象归宗，气运流转…', '太虚之中，心念为引…'];
    const icons: Record<string, string> = { meihua: '🌺', liuyao: '🪙', bazi: '📜', lingqian: '🎋', ziwei: '🔮' };
    return (
      <div className="mt-3 p-6 bg-[#1a1a2e] border border-gold/30 rounded-2xl text-center">
        <div className="relative w-24 h-24 mx-auto mb-5">
          <div className="w-24 h-24 rounded-full animate-[spin_1.5s_ease-in-out_infinite] flex items-center justify-center"
            style={{ background: 'radial-gradient(circle, #d4a853 30%, #8b6914 70%)', border: '4px solid #6b4f12', boxShadow: '0 0 30px rgba(212,168,83,0.25)' }}>
            <span className="text-2xl">{icons[method] || '🔮'}</span>
          </div>
          <div className="absolute inset-0 rounded-full border-2 border-gold/30 animate-ping" />
        </div>
        {method === 'liuyao' && tosses > 0 && (
          <div className="flex justify-center gap-1.5 mb-4">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${i < tosses ? 'bg-gold/30 text-gold' : 'bg-ink-border/30 text-paper/10'}`}>
                {i < tosses ? (Math.random() > 0.5 ? '⚊' : '⚋') : '○'}
              </div>
            ))}
          </div>
        )}
        <p className="text-gold/70 text-sm animate-pulse">
          {method === 'liuyao' && tosses < 6 ? `第 ${tosses + 1} 爻，请凝神…` : PHRASES[tosses % 4]}
        </p>
        <p className="text-paper/20 text-xs mt-1">
          {method === 'liuyao' ? `已掷 ${tosses} / 6 爻` : '穷观阵正在推演…'}
        </p>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="mt-3 p-4 bg-[#1a1a2e] border border-red-400/30 rounded-2xl">
        <div className="text-red-300 text-sm font-bold">起卦失败</div>
        <p className="mt-2 text-paper/45 text-xs leading-relaxed">{castError || '请确认后台服务已启动后重试'}</p>
        <div className="flex gap-2 mt-4">
          <button
            onClick={() => { setCastError(''); setPhase('input'); }}
            className="btn-primary flex-1 py-2 text-sm"
          >
            重新起卦
          </button>
          <button onClick={onCancel} className="px-4 py-2 text-paper/30 hover:text-paper text-sm">关闭</button>
        </div>
      </div>
    );
  }

  // 结果阶段
  if (phase === 'done' && castResult) {
    const castEntry = { id: `tmp_${method}`, method, label: '', result: castResult, timestamp: Date.now() };
    return (
      <div className="mt-3 inline-cast-result">
        <CastResultCard cast={castEntry} />
        <div className="inline-cast-actions flex gap-2 mt-3">
          <button onClick={() => onCast(castResult, method)} className="btn-primary flex-1 py-2 text-sm">发送给爻光解读 🔮</button>
          <button onClick={onCancel} className="px-4 py-2 text-paper/30 hover:text-paper text-sm">放弃</button>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════
  //  输入阶段 UI
  // ════════════════════════════════════════

  const methodLabel: Record<string, JSX.Element | string> = {
    meihua: '🌺 梅花易数',
    liuyao: <><AncientCoin size={14} className="text-purple-300 mr-1" />六爻纳甲</>,
    bazi: '📜 八字排盘',
    ziwei: '🔮 紫微斗数',
    lingqian: '🎋 灵签占辞',
  };

  return (
    <div className="mt-3 p-4 bg-[#1a1a2e] border border-gold/30 rounded-2xl">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-gold font-bold text-sm">{methodLabel[method] || '占卜'}</h3>
        <button onClick={onCancel} className="text-paper/30 hover:text-paper text-sm">取消</button>
      </div>

      {/* 梅花易数 */}
      {method === 'meihua' && (
        <div>
          <div className="flex gap-2 mb-3">
            {[{ id: 'random', label: '🎲 随机' }, { id: 'number', label: '🔢 数字' }, { id: 'time', label: '🕐 时辰' }].map(o => (
              <button key={o.id} onClick={() => setSubMethod(o.id)}
                className={`flex-1 py-2 rounded-lg text-xs transition-all ${subMethod === o.id ? 'bg-gold/20 border border-gold text-gold' : 'border border-ink-border text-paper/50 hover:border-gold/30'}`}>
                {o.label}
              </button>
            ))}
          </div>
          {subMethod === 'number' && (
            <div className="flex gap-2 mb-3">
              {(['num1','num2','num3'] as const).map((k, i) => (
                <input key={k} type="number" min={1} max={99}
                  value={(numbers as any)[k]} onChange={e => setNumbers(p => ({ ...p, [k]: +e.target.value }))}
                  className="input-field w-16 text-center" placeholder={['一','二','三'][i]} />
              ))}
            </div>
          )}
          <button onClick={castMeihua} className="btn-primary w-full py-2 text-sm">起卦 🔮</button>
        </div>
      )}

      {/* 六爻 */}
      {method === 'liuyao' && (
        <div>
          <p className="text-paper/40 text-xs mb-3">心有所疑，铜钱自明。六次掷币，每次凝神默念所问。</p>
          <button onClick={castLiuyao} className="btn-primary w-full py-2 text-sm">摇卦 🪙</button>
        </div>
      )}

      {/* 八字 */}
      {method === 'bazi' && (
        <div>
          {showPicker ? (
            <LocationPicker
              initialLon={location.lon} initialLat={location.lat} initialName={location.name}
              onSave={(lon, lat, name) => { setLocation({ lon, lat, name }); setShowPicker(false); }}
            />
          ) : (
            <div className="space-y-2 mb-3">
              <DateInputs data={baziData} onChange={setBaziData} showGender showLocation onClickLocation={() => setShowPicker(true)} locationName={location.name} />
            </div>
          )}
          <button onClick={castBazi} className="btn-primary w-full py-2 text-sm">排盘 📜</button>
        </div>
      )}

      {/* 灵签 */}
      {method === 'lingqian' && (
        <LingqianDraw compact onComplete={(qianNo) => castLingqian(qianNo)} />
      )}

      {/* 紫微斗数 */}
      {method === 'ziwei' && (
        <div>
          <div className="space-y-2 mb-3">
            <DateInputs data={ziweiData} onChange={setZiweiData} showGender showLocation onClickLocation={() => setShowPicker(true)} locationName={location.name} yearStart={1970} />
            {/* 派别选择 */}
            <div className="flex gap-2 items-center">
              <span className="text-xs text-paper/40">派别：</span>
              {(['zhongzhou','sanhe','feixing'] as const).map(s => (
                <button key={s} onClick={() => setZiweiSchool(s)}
                  className={`px-3 py-1 text-xs rounded-full border transition ${ziweiSchool === s ? 'border-amber-400/60 bg-amber-400/10 text-amber-300' : 'border-paper/10 text-paper/40 hover:border-paper/20'}`}>
                  {{zhongzhou:'中州',sanhe:'三合',feixing:'飞星'}[s]}
                </button>
              ))}
            </div>
          </div>
          <button onClick={castZiwei} className="btn-primary w-full py-2 text-sm">排定星盘 🔮</button>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════
//  共享日期输入组件（消除 inline select 重复）
// ════════════════════════════════════════

function DateInputs({ data, onChange, showGender, showLocation, onClickLocation, locationName, yearStart = 1980 }: {
  data: Record<string, number>;
  onChange: (fn: (prev: Record<string, number>) => Record<string, number>) => void;
  showGender?: boolean;
  showLocation?: boolean;
  onClickLocation?: () => void;
  locationName?: string;
  yearStart?: number;
}) {
  const update = (key: string) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    onChange(prev => ({ ...prev, [key]: +e.target.value }));

  return <>
    <div className="flex gap-2">
      <select value={data.year || yearStart} onChange={update('year')} className="input-field flex-1 text-sm">
        {Array.from({ length: 60 }, (_, i) => <option key={i} value={yearStart + i}>{yearStart + i}年</option>)}
      </select>
      <select value={data.month || 1} onChange={update('month')} className="input-field flex-1 text-sm">
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}月</option>)}
      </select>
      <select value={data.day || 1} onChange={update('day')} className="input-field flex-1 text-sm">
        {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}日</option>)}
      </select>
    </div>
    <div className="flex gap-2">
      <select value={data.hour || 12} onChange={update('hour')} className="input-field flex-1 text-sm">
        {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{i}时</option>)}
      </select>
      {showGender && (
        <select value={(data.gender ?? 1)} onChange={update('gender')} className="input-field flex-1 text-sm">
          <option value={1}>♂ 男</option>
          <option value={0}>♀ 女</option>
        </select>
      )}
      {showLocation && onClickLocation && (
        <button onClick={onClickLocation} className="input-field flex-1 text-sm text-left text-paper/50">
          📍 {locationName || '选择地点'}
        </button>
      )}
    </div>
  </>;
}
