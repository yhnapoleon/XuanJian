import { motion } from 'framer-motion';

interface Props {
  role: 'user' | 'assistant' | 'system';
  content: string;
  isStreaming?: boolean;
}

export default function ChatBubble({ role, content, isStreaming }: Props) {
  const isUser = role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-gold/15 border border-gold/30 text-paper'
            : 'bg-ink-bg border border-ink-border text-paper'
        } ${isStreaming ? 'typing-cursor' : ''}`}
      >
        {isUser ? (
          <p>{content}</p>
        ) : (
          <div className="whitespace-pre-wrap">{content}</div>
        )}
      </div>
    </motion.div>
  );
}
