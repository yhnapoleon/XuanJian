import { useState } from 'react';
import { motion } from 'framer-motion';
import type { DivinationMethod, MeihuaSubMethod } from '../../types';

const SUB_METHODS = [
  { id: 'number' as MeihuaSubMethod, name: '数字起卦', hint: '默想三数' },
  { id: 'time' as MeihuaSubMethod, name: '时间起卦', hint: '取当下时辰' },
  { id: 'random' as MeihuaSubMethod, name: '随机起卦', hint: '天人感应' },
];

const METHOD_LABELS: Record<DivinationMethod, string> = {
  meihua: '梅花易数',
  liuyao: '六爻纳甲',
  lingqian: '灵签占辞',
  bazi: '八字简批',
  ziwei: '紫微斗数',
};

const METHOD_BUTTONS: Record<DivinationMethod, string> = {
  meihua: '开始起卦 🌸',
  liuyao: '开始摇卦 🪙',
  lingqian: '抽取灵签 🏷️',
  bazi: '开始排盘 📅',
  ziwei: '开始排盘 🔮',
};

const METHOD_HINTS: Record<DivinationMethod, string> = {
  meihua: '越具体越好——卦象会给出更有针对性的启示',
  liuyao: '六爻以摇卦得象，默想所问之事，心诚则灵',
  lingqian: '灵签为您抽取卦辞爻辞，心有所问，神明指引',
  bazi: '请输入您的出生时间和所问之事',
  ziwei: '请输入出生信息以排定十二宫星盘',
};

export default function QuestionInput({
  method,
  subMethod,
  onSubMethodChange,
  onSubmit,
  onBack,
}: {
  method: DivinationMethod;
  subMethod: MeihuaSubMethod;
  onSubMethodChange: (s: MeihuaSubMethod) => void;
  onSubmit: (q: string, params: Record<string, any>) => void;
  onBack: () => void;
}) {
  const [question, setQuestion] = useState('');
  const [nums, setNums] = useState(['', '', '']);
  const isMeihua = method === 'meihua';

  const handleSubmit = () => {
    if (!question.trim()) return;
    const params: Record<string, any> = {};
    if (isMeihua) {
      if (subMethod === 'number') {
        params.num1 = parseInt(nums[0]) || 1;
        params.num2 = parseInt(nums[1]) || 2;
        params.num3 = parseInt(nums[2]) || 3;
      } else if (subMethod === 'time') {
        const now = new Date();
        params.num1 = now.getFullYear();
        params.num2 = now.getMonth() + 1;
        params.num3 = now.getDate();
      } else {
        params.num1 = Math.floor(Math.random() * 999) + 1;
        params.num2 = Math.floor(Math.random() * 999) + 1;
        params.num3 = Math.floor(Math.random() * 999) + 1;
      }
    }
    onSubmit(question.trim(), params);
  };

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-2">
        <h2 className="text-2xl gold-text font-bold">请描述您心中之事</h2>
      </div>
      <p className="text-paper/40 text-sm mb-6">
        {METHOD_HINTS[method]}
      </p>

      {/* 起卦子方式（仅梅花易数） */}
      {isMeihua && (
        <div className="flex gap-2 mb-6">
          {SUB_METHODS.map((sm) => (
            <button
              key={sm.id}
              onClick={() => onSubMethodChange(sm.id)}
              className={`flex-1 py-2 px-3 rounded-lg text-sm transition-all ${
                subMethod === sm.id
                  ? 'bg-gold/20 border border-gold text-gold'
                  : 'border border-ink-border text-paper/50 hover:border-gold/30'
              }`}
            >
              <div>{sm.name}</div>
              <div className="text-xs opacity-60">{sm.hint}</div>
            </button>
          ))}
        </div>
      )}

      {/* 数字输入（仅梅花 · 数字起卦） */}
      {isMeihua && subMethod === 'number' && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="flex gap-3 mb-6"
        >
          {[0, 1, 2].map((i) => (
            <input
              key={i}
              type="number"
              value={nums[i]}
              onChange={(e) => {
                const next = [...nums];
                next[i] = e.target.value;
                setNums(next);
              }}
              placeholder={['上卦数', '下卦数', '动爻数'][i]}
              className="input-field text-center text-lg"
            />
          ))}
        </motion.div>
      )}

      {/* 问题输入 */}
      <div className="card mb-6">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            method === 'liuyao'
              ? '例如：这次投资能成吗？和这人合作前景如何？...'
              : method === 'lingqian'
              ? '例如：今日运势如何？这件事的吉凶...'
              : '例如：最近想换工作，不知道时机是否合适...'
          }
          rows={4}
          className="input-field resize-none"
        />
        <p className="text-paper/20 text-xs mt-2">
          {isMeihua
            ? '梅花易数以数起卦，数字 + 心念共振'
            : method === 'liuyao'
            ? '六爻摇卦即将开始，请先静心默想所问之事'
            : method === 'lingqian'
            ? '系统将为您随机抽取卦辞爻辞'
            : '隐私安全：所有对话数据仅存储在您的本地设备'}
        </p>
      </div>

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-secondary flex-1">返回</button>
        <button
          onClick={handleSubmit}
          disabled={!question.trim()}
          className="btn-primary flex-1 disabled:opacity-50"
        >
          {METHOD_BUTTONS[method]}
        </button>
      </div>
    </div>
  );
}
