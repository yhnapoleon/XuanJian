import { useState, useRef, useEffect } from 'react';

interface Props {
  onSend: (message: string) => void;
  onQuickCast: (method: string) => void;
  isLoading: boolean;
}

export default function ChatInput({ onSend, onQuickCast, isLoading }: Props) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setInput('');
    // Reset height
    if (inputRef.current) inputRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="chat-input-desk border-t border-ink-border p-3">
      <div className="flex gap-2 items-end">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="和爻老板聊聊..."
          rows={1}
          className="flex-1 chat-textarea border border-ink-border rounded-xl px-4 py-2.5 text-sm text-paper placeholder-paper/25 resize-none focus:outline-none focus:border-gold/50 transition-colors"
          style={{ minHeight: '42px', maxHeight: '120px' }}
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || isLoading}
          className="btn-primary text-sm px-4 py-2.5 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
        >
          {isLoading ? '观象' : '递简'}
        </button>
      </div>
      <div className="flex gap-1.5 mt-2 flex-wrap">
        {[
          { method: 'meihua', label: '梅花', tip: '数字起卦' },
          { method: 'liuyao', label: '六爻', tip: '铜钱摇卦' },
          { method: 'bazi', label: '八字', tip: '四柱排盘' },
          { method: 'lingqian', label: '灵签', tip: '周易抽签' },
          { method: 'ziwei', label: '紫微', tip: '星盘斗数' },
        ].map(m => (
          <button
            key={m.method}
            onClick={() => onQuickCast(m.method)}
            disabled={isLoading}
            title={m.tip}
            className="qiongguan-tool text-xs px-2.5 py-1 rounded-lg border border-gold/15 text-gold/55 hover:text-gold hover:border-gold/45 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
