import { useRef, useEffect } from 'react';
import type { ChatMsg, CastEntry } from '../../stores/chatStore';
import CastResultCard from './CastResultCard';
import MarkdownMessage from './MarkdownMessage';

const AVATAR_URL = '/assets/yaoguang/yaoguang-face.png';

interface Props {
  messages: ChatMsg[];
  isLoading: boolean;
  onCastTrigger: (method: string) => void;
  onOpenProfile: () => void;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}

function sanitizeHtml(html: string): string {
  // Basic sanitization - remove script tags and dangerous attributes
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

function renderContent(msg: ChatMsg) {
  const content = msg.content || '';
  const hasMarkdownSignals = /(^|\s)#{1,6}\s|(^|\s)---\s|(^|\s)\|.+\||\*\*[^*]+\*\*/m.test(content);
  // 解读正文优先按 Markdown 渲染；只有开场白/旧 HTML 片段走 HTML。
  const hasHtml = !hasMarkdownSignals && (msg.html || /<[a-z][\s\S]*>/i.test(content));
  if (hasHtml && content) {
    return (
      <div
        className="message-html prose-invert prose-sm max-w-none"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }}
      />
    );
  }
  return <MarkdownMessage content={htmlToMarkdownText(content)} />;
}

function htmlToMarkdownText(content: string): string {
  if (!/<\/?[a-z][\s\S]*>/i.test(content)) return content;
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<p(?:\s+[^>]*)?>/gi, '')
    .replace(/<\/div\s*>/gi, '\n\n')
    .replace(/<div(?:\s+[^>]*)?>/gi, '')
    .replace(/<\/?span(?:\s+[^>]*)?>/gi, '')
    .replace(/<\/?strong(?:\s+[^>]*)?>/gi, '**')
    .replace(/<\/?b(?:\s+[^>]*)?>/gi, '**')
    .replace(/<\/?em(?:\s+[^>]*)?>/gi, '*')
    .replace(/<\/?i(?:\s+[^>]*)?>/gi, '*')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .trim();
}

export default function MessageList({ messages, isLoading, onCastTrigger, onOpenProfile, messagesEndRef }: Props) {
  // Detect CAST triggers in messages
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg?.castTrigger && lastMsg.role === 'assistant') {
      onCastTrigger(lastMsg.castTrigger);
    }
  }, [messages]);

  if (messages.length === 0) return null;

  return (
    <div className="message-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-thin">
      {messages
        .filter(m => m.role !== 'system')
        .filter(m => !(m.role === 'assistant' && !m.content?.trim() && !m.castTrigger && !m.castResult))
        .map((msg) => (
        <div
          key={msg.id}
          className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
        {msg.role === 'assistant' && (
          <img
            src={AVATAR_URL}
            alt="爻光"
            className="w-9 h-9 rounded-full ring-2 ring-gold/40 object-cover object-center shrink-0 mt-1 shadow-lg shadow-gold/10"
          />
        )}
          <div
            className={`message-bubble max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'message-bubble--user bg-gold/15 border border-gold/20 text-paper'
                : msg.role === 'system'
                ? 'bg-purple-900/20 border border-purple-500/20 text-paper/60 italic text-xs'
                : msg.role === 'divination'
                ? 'message-bubble--cast bg-[#1a1a2e] border border-gold/30 text-paper w-full max-w-full rounded-xl'
                : 'message-bubble--assistant bg-[#1a1a2e] border border-ink-border text-paper'
            }`}
          >
            {msg.role === 'assistant' && (
              <div className="text-gold/60 text-xs mb-1.5 font-medium">爻光</div>
            )}
            {msg.role === 'user' && (
              <div className="text-right text-paper/30 text-xs mb-1">你</div>
            )}
            {msg.role === 'divination' && msg.castResult && msg.castTrigger ? (
              <CastResultCard cast={{
                id: msg.id,
                method: msg.castTrigger as any,
                label: '',
                result: msg.castResult,
                timestamp: msg.timestamp,
              }} />
            ) : (
              renderContent(msg)
            )}
            {msg.role === 'assistant' && /填个档|填写档案|建档/.test(msg.content || '') && (
              <button
                onClick={onOpenProfile}
                className="mt-3 btn-primary text-xs px-4 py-1.5 animate-pulse"
              >
                📋 填写档案
              </button>
            )}
            {msg.castTrigger && msg.role === 'assistant' && !msg.castResult && (
              <button
                onClick={() => onCastTrigger(msg.castTrigger!)}
                className="mt-3 btn-primary text-xs px-4 py-1.5 animate-pulse"
              >
                📿 开始占卜
              </button>
            )}
            {msg.castResult && (
              <div className="mt-2 text-gold/40 text-xs">
                —— 卦已解毕
              </div>
            )}
          </div>
        </div>
      ))}

      {isLoading && (
        <div className="flex justify-start gap-2">
          <img
            src={AVATAR_URL}
            alt="爻光"
            className="w-9 h-9 rounded-full ring-2 ring-gold/40 object-cover object-center shrink-0 mt-1"
          />
          <div className="message-bubble message-bubble--assistant bg-[#1a1a2e] border border-ink-border rounded-2xl px-4 py-3 text-sm text-paper/60">
            <div className="text-gold/60 text-xs mb-1.5 font-medium">爻光</div>
            <div className="flex space-x-1.5">
              <span className="w-2 h-2 bg-gold/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-gold/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-gold/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
