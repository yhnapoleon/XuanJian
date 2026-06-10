import { useCallback } from 'react';
import { useDivinationStore } from '../stores/divinationStore';
import { useChatStore } from '../stores/chatStore';
import { castDivination, streamChat, healthCheck, type CastParams } from '../services/api';

export function useDivination() {
  const store = useDivinationStore();
  const chat = useChatStore();

  /**
   * 统一起卦入口
   * - 从 divinationStore 读取参数（供 Divination 页面使用）
   * - 或接受外部传入的 params（供 InlineCastModal 内联使用）
   */
  const cast = useCallback(async (inlineParams?: Omit<CastParams, 'method'> & { method?: string }) => {
    let payload: CastParams;

    if (inlineParams) {
      // 内联模式：从外部传入（InlineCastModal）
      payload = {
        method: inlineParams.method || 'meihua',
        sub_method: inlineParams.sub_method,
        params: inlineParams.params,
        preferences: inlineParams.preferences,
        target_date: inlineParams.target_date,
        target_start: inlineParams.target_start,
        target_end: inlineParams.target_end,
      };
    } else {
      // 标准模式：从 store 读取（Divination 页面）
      const state = useDivinationStore.getState();
      payload = {
        method: state.method,
        sub_method: state.subMethod,
        params: state.params,
        preferences: state.preferences,
      };
    }

    const data = await castDivination(payload);

    // 仅标准模式更新 store
    if (!inlineParams) {
      store.setSessionId(data.session_id);
      store.setHexagram(data.hexagram);
      chat.addMessage({
        id: `msg-init`,
        role: 'assistant',
        content: data.initial_message || '卦象已显现...',
        timestamp: Date.now(),
      });
    }

    return data;
  }, []);

  /**
   * 发送消息 + SSE 流式接收（供 Divination 页面的解卦对话区使用）
   */
  const sendMessage = useCallback(async (message: string) => {
    const { sessionId } = useDivinationStore.getState();
    const { messages } = useChatStore.getState();

    chat.addMessage({
      id: `msg-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: Date.now(),
    });

    chat.startStreaming();

    try {
      await streamChat(
        {
          session_id: sessionId,
          message,
          history: messages.slice(-20).map(m => ({ role: m.role, content: m.content })),
        },
        (token) => chat.appendToken(token),
      );
    } catch (e) {
      console.error('Stream error:', e);
      chat.appendToken('\n\n[响应中断，请重试]');
    }

    chat.endStreaming();
  }, []);

  const checkConnection = useCallback(async () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI?.checkBackend) {
      return (window as any).electronAPI.checkBackend();
    }
    return healthCheck();
  }, []);

  return { cast, sendMessage, checkConnection };
}
