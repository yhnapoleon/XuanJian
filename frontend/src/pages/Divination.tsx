import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDivinationStore } from '../stores/divinationStore';
import { useChatStore } from '../stores/chatStore';
import { useDivination } from '../hooks/useDivination';
import MethodSelector from '../components/divination/MethodSelector';
import PreferencePanel from '../components/divination/PreferencePanel';
import QuestionInput from '../components/divination/QuestionInput';
import HexagramCast from '../components/divination/HexagramCast';
import HexagramDisplay from '../components/divination/HexagramDisplay';
import LiuyaoToss from '../components/divination/LiuyaoToss';
import LiuyaoInput from '../components/divination/LiuyaoInput';
import LiuyaoDisplay from '../components/divination/LiuyaoDisplay';
import LingqianDraw from '../components/divination/LingqianDraw';
import LingqianDisplay from '../components/divination/LingqianDisplay';
import BaziInput from '../components/divination/BaziInput';
import BaziDisplay from '../components/divination/BaziDisplay';
import BaziPillarAnimation from '../components/divination/BaziPillarAnimation';
import ZiweiInput from '../components/divination/ZiweiInput';
import ZiweiDisplay from '../components/divination/ZiweiDisplay';
import ChatBubble from '../components/chat/ChatBubble';
import type { DivinationMethod, MeihuaSubMethod, Preference } from '../types';

export default function Divination() {
  const store = useDivinationStore();
  const chat = useChatStore();
  const { cast, sendMessage } = useDivination();
  const [input, setInput] = useState('');
  const [casting, setCasting] = useState(false);
  const [error, setError] = useState('');

  const animationFloorMs = (method: DivinationMethod) => ({
    meihua: 5200,
    liuyao: 5200,
    bazi: 7200,
    ziwei: 7200,
    lingqian: 3600,
  }[method] || 3600);

  const runWithAnimationFloor = async (method: DivinationMethod, request: () => Promise<any>) => {
    const startedAt = Date.now();
    const result = await request().then(
      (data) => ({ ok: true as const, data }),
      (error) => ({ ok: false as const, error }),
    );
    const elapsed = Date.now() - startedAt;
    const remaining = animationFloorMs(method) - elapsed;
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
    if (!result.ok) {
      throw result.error;
    }
    return result.data;
  };

  const handleMethodSelect = (method: DivinationMethod) => {
    store.setMethod(method);
    store.setStep('preference');
  };

  const handlePreferenceDone = (prefs: Preference[]) => {
    store.setPreferences(prefs);
    if (store.method === 'bazi') {
      store.setStep('bazi-input');
    } else if (store.method === 'liuyao') {
      store.setStep('liuyao-input');
    } else if (store.method === 'ziwei') {
      store.setStep('ziwei-input');
    } else {
      store.setStep('question');
    }
  };

  const handleQuestionSubmit = async (question: string, params: Record<string, any>) => {
    store.setQuestion(question);
    store.setParams({ ...params, question });

    if (store.method === 'liuyao') {
      // 六爻：进入摇卦环节
      store.setStep('liuyao-toss');
      return;
    }

    if (store.method === 'lingqian') {
      store.setStep('lingqian-draw');
      return;
    }

    if (store.method === 'bazi' || store.method === 'ziwei') {
      // 八字/紫微：直接排盘
      store.setStep('casting');
      setCasting(true);
      try {
        await runWithAnimationFloor(store.method, () => cast());
        setCasting(false);
        store.setStep('interpreting');
      } catch (e: any) {
        setCasting(false);
        const label = store.method === 'ziwei' ? '排盘' : store.method === 'bazi' ? '排盘' : '起卦';
        setError(`${label}失败: ${e.message || '请确认后台服务已启动'}`);
        store.setStep(store.method === 'bazi' ? 'bazi-input' : store.method === 'ziwei' ? 'ziwei-input' : 'question');
      }
      return;
    }

    store.setStep('casting');
    setCasting(true);

    try {
      await runWithAnimationFloor(store.method, () => cast());
      setCasting(false);
      store.setStep('interpreting');
    } catch (e: any) {
      setCasting(false);
      setError(`起卦失败: ${e.message || '请确认后台服务已启动'}`);
      store.setStep('question');
    }
  };

  const handleSend = async () => {
    const msg = input.trim();
    if (!msg || chat.isStreaming) return;
    setInput('');
    await sendMessage(msg);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-7.5rem)]">
      {/* Error Toast */}
      {error && (
        <div className="mx-4 mt-2 p-3 bg-red-900/40 border border-red-700/50 rounded-lg text-red-300 text-sm flex items-start gap-2">
          <span className="shrink-0">⚠️</span>
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-200">✕</button>
        </div>
      )}
      <AnimatePresence mode="wait">
        {/* Step 1: 方式选择 */}
        {store.step === 'method-select' && (
          <motion.div
            key="method"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <MethodSelector onSelect={handleMethodSelect} />
          </motion.div>
        )}

        {/* Step 2: 偏好 */}
        {store.step === 'preference' && (
          <motion.div
            key="preference"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <PreferencePanel
              preferences={store.preferences}
              onDone={handlePreferenceDone}
              onBack={() => store.setStep('method-select')}
            />
          </motion.div>
        )}

        {/* Step 3: 输入问题 */}
        {store.step === 'question' && (
          <motion.div
            key="question"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <QuestionInput
              method={store.method}
              subMethod={store.subMethod}
              onSubMethodChange={store.setSubMethod}
              onSubmit={handleQuestionSubmit}
              onBack={() => store.setStep('preference')}
            />
          </motion.div>
        )}

        {/* Step 3b: 八字输入 */}
        {store.step === 'bazi-input' && (
          <motion.div
            key="bazi-input"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <BaziInput
              onSubmit={handleQuestionSubmit}
              onBack={() => store.setStep('preference')}
            />
          </motion.div>
        )}

        {/* Step 3c: 六爻输入 */}
        {store.step === 'liuyao-input' && (
          <motion.div
            key="liuyao-input"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <LiuyaoInput
              onSubmit={handleQuestionSubmit}
              onBack={() => store.setStep('preference')}
            />
          </motion.div>
        )}

        {/* Step 3d: 紫微斗数输入 */}
        {store.step === 'ziwei-input' && (
          <motion.div
            key="ziwei-input"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <ZiweiInput
              onSubmit={handleQuestionSubmit}
            />
          </motion.div>
        )}

        {/* Step 4: 起卦动画 (梅花) */}
        {store.step === 'casting' && (
          <motion.div
            key="casting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {store.method === 'bazi' ? (
              <BaziPillarAnimation mode="loading" />
            ) : store.method === 'ziwei' ? (
              <div className="flex min-h-[calc(100vh-7.5rem)] items-center justify-center p-6">
                <div className="ziwei-starmap-loading">
                  <div className="ziwei-starmap-loading__stars" />
                  <div className="ziwei-starmap-loading__rings">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="ziwei-starmap-loading__text">
                    <p>校准星历，推演十二宫位...</p>
                    <span>穷观阵正在等待星曜归位</span>
                  </div>
                </div>
              </div>
            ) : (
              <HexagramCast
                casting={casting}
                method={store.method}
                subMethod={store.subMethod}
                params={store.params}
              />
            )}
          </motion.div>
        )}

        {/* Step 4b: 六爻摇卦 */}
        {store.step === 'liuyao-toss' && (
          <motion.div
            key="liuyao-toss"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <LiuyaoToss
              onBack={() => store.setStep('liuyao-input')}
              onComplete={async (coin_values) => {
                setCasting(true);
                try {
                  store.setParams({ ...store.params, coin_values });
                  await runWithAnimationFloor('liuyao', () => cast());
                  setCasting(false);
                  store.setStep('interpreting');
                } catch (e: any) {
                  setCasting(false);
                  setError(`起卦失败: ${e.message}`);
                  store.setStep('liuyao-input');
                }
              }}
            />
          </motion.div>
        )}

        {/* Step 4c: 灵签抽签 */}
        {store.step === 'lingqian-draw' && (
          <motion.div
            key="lingqian-draw"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <LingqianDraw
              onBack={() => store.setStep('question')}
              onComplete={async (qian_no) => {
                setCasting(true);
                try {
                  store.setParams({ ...store.params, qian_no });
                  await runWithAnimationFloor('lingqian', () => cast());
                  setCasting(false);
                  store.setStep('interpreting');
                } catch (e: any) {
                  setCasting(false);
                  setError(`抽签失败: ${e.message || '请确认后台服务已启动'}`);
                  store.setStep('question');
                }
              }}
            />
          </motion.div>
        )}

        {/* Step 5: 解卦 + 对话 */}
        {store.step === 'interpreting' && (
          <motion.div
            key="interpreting"
            className="flex flex-col flex-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {/* 卦象展示 */}
            {store.hexagram && (
              <div className="px-4 pt-4">
                {store.method === 'liuyao' && store.hexagram ? (
                  <LiuyaoDisplay
                    ben_gua={store.hexagram.ben_gua}
                    bian_gua={store.hexagram.bian_gua}
                    moving_lines={store.hexagram.moving_lines || []}
                    ri_gan={store.hexagram.ri_gan || '甲'}
                    ri_zhi={store.hexagram.ri_zhi || '子'}
                    yue_zhi={store.hexagram.yue_zhi || '子'}
                    zhuanggua={(store.hexagram as any).zhuanggua}
                  />
                ) : store.method === 'lingqian' ? (
                  <LingqianDisplay result={store.hexagram} />
                ) : store.method === 'bazi' ? (
                  <BaziDisplay result={store.hexagram} />
                ) : store.method === 'ziwei' ? (
                  <ZiweiDisplay data={store.hexagram} />
                ) : (
                  <>
                    <HexagramDisplay hexagram={store.hexagram} />
                    {store.hexagram.tiyong && (
                      <div className="card mt-4">
                        <h3 className="text-gold font-bold text-sm mb-2">体用生克</h3>
                        <div className="flex items-center gap-3 mb-2 text-sm">
                          <span className="px-2 py-1 rounded bg-gold/10 text-gold">
                            体：{store.hexagram.tiyong.ti.name}({store.hexagram.tiyong.ti.element})
                          </span>
                          <span className="text-paper/30">{'→'}</span>
                          <span className="px-2 py-1 rounded bg-ink-border/30 text-paper/70">
                            用：{store.hexagram.tiyong.yong.name}({store.hexagram.tiyong.yong.element})
                          </span>
                          <span className={`px-2 py-1 rounded text-xs font-bold ${
                            ['受生','比和','克'].includes(store.hexagram.tiyong.relation)
                              ? 'bg-emerald-400/10 text-emerald-400'
                              : 'bg-red-400/10 text-red-400'
                          }`}>
                            {store.hexagram.tiyong.judgment}
                          </span>
                        </div>
                        <p className="text-paper/60 text-xs leading-relaxed">
                          {store.hexagram.tiyong.detail}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 对话区域 */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {chat.messages.map((msg) => (
                <ChatBubble key={msg.id} role={msg.role} content={msg.content} />
              ))}
              {chat.isStreaming && chat.currentReply && (
                <ChatBubble
                  role="assistant"
                  content={chat.currentReply}
                  isStreaming
                />
              )}
            </div>

            {/* 输入框 */}
            <div className="p-4 border-t border-ink-border bg-ink-bg/80">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="输入您的回复..."
                  disabled={chat.isStreaming}
                  className="input-field flex-1"
                />
                <button
                  onClick={handleSend}
                  disabled={chat.isStreaming || !input.trim()}
                  className="btn-primary px-6 disabled:opacity-50"
                >
                  发送
                </button>
              </div>
              <div className="flex gap-3 mt-3">
                <button
                  onClick={() => { store.reset(); chat.clear(); }}
                  className="btn-secondary text-sm py-2"
                >
                  重新起卦
                </button>
                <button
                  onClick={() => {
                    sendMessage('请根据卦象给我一些建议');
                  }}
                  disabled={chat.isStreaming}
                  className="btn-secondary text-sm py-2 disabled:opacity-50"
                >
                  请给我建议 💡
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
