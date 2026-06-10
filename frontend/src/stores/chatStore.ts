import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'divination';
  content: string;
  html?: boolean;
  castTrigger?: string;        // 'meihua' | 'liuyao' | 'bazi' | 'lingqian'
  castResult?: any;            // 起卦结果
  timestamp: number;
}

export interface UserStats {
  name?: string;
  bazi?: any;
  birth?: { year: number; month: number; day: number; hour: number; minute: number; gender: number; lon: number; lat: number; locationName: string };
  occupation?: string;
  hobbies?: string;
  goals?: string;
  relationship?: string;
}

interface ChatState {
  messages: ChatMsg[];
  sessionId: string | null;
  isLoading: boolean;
  streamingContent: string;
  castActive: string | null;        // 当前激活的占卜方式
  showCastModal: boolean;
  userStats: UserStats;
  castHistory: CastEntry[];         // 所有占卜历史
  sidebarOpen: boolean;             // 侧边栏开关

  addMessage: (msg: Omit<ChatMsg, 'id' | 'timestamp'>) => string;
  setMessages: (messages: ChatMsg[]) => void;
  appendStreamToken: (msgId: string, token: string) => void;
  setStreaming: (id: string | null) => void;
  setSessionId: (id: string | null) => void;
  setCastModal: (show: boolean) => void;
  setCastActive: (method: string | null) => void;
  updateCastResult: (msgId: string, result: any) => void;
  addCastHistory: (entry: CastEntry) => void;
  replaceCastHistory: (entries: CastEntry[]) => void;
  removeCastHistory: (id: string) => void;
  clearCastHistory: () => void;
  setSidebarOpen: (open: boolean) => void;
  updateUserStats: (stats: Partial<UserStats>) => void;
  clearChat: () => void;
}

export interface CastEntry {
  id: string;
  dbId?: string;           // 后端 DB session UUID，用于删除
  method: string;         // meihua | liuyao | bazi | lingqian | ziwei
  label: string;           // 卦名 / 日柱 / 签文摘要
  result: any;             // 完整结果
  timestamp: number;
  targetDate?: string | null;
  targetStart?: string | null;
  targetEnd?: string | null;
}

let midCounter = 0;

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],
      sessionId: null,
      isLoading: false,
      streamingContent: '',
      castActive: null,
      showCastModal: false,
      userStats: {},
      castHistory: [],
      sidebarOpen: false,

      addMessage: (msg) => {
        const id = `msg_${Date.now()}_${midCounter++}`;
        set(s => ({
          messages: [...s.messages, { ...msg, id, timestamp: Date.now() }],
        }));
        return id;
      },

      setMessages: (messages) => set({ messages }),

      appendStreamToken: (msgId, token) => {
        set(s => ({
          messages: s.messages.map(m =>
            m.id === msgId ? { ...m, content: m.content + token } : m
          ),
        }));
      },

      setStreaming: (id) => {
        set({ isLoading: id !== null, streamingContent: id ? '' : '' });
      },

      setSessionId: (id) => set({ sessionId: id }),

      setCastModal: (show) => set({ showCastModal: show }),

      setCastActive: (method) => set({ castActive: method }),

      updateCastResult: (msgId, result) => {
        set(s => ({
          messages: s.messages.map(m =>
            m.id === msgId ? { ...m, castResult: result } : m
          ),
        }));
      },

      addCastHistory: (entry) => {
        set(s => ({
          castHistory: [entry, ...s.castHistory].slice(0, 100),
        }));
      },

      replaceCastHistory: (entries) => set({ castHistory: entries }),

      removeCastHistory: (id) => {
        set(s => ({ castHistory: s.castHistory.filter(c => c.id !== id) }));
      },

      clearCastHistory: () => set({ castHistory: [] }),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      updateUserStats: (stats) => {
        set(s => ({ userStats: { ...s.userStats, ...stats } }));
      },

      clearChat: () => set({ messages: [], sessionId: null }),
    }),
    {
      name: 'xuanjian-chat',
      partialize: (state) => ({
        messages: state.messages.slice(-50),
        sessionId: state.sessionId,
        userStats: state.userStats,
        // castHistory 不持久化，每次从后端 API 拉取，DB 为唯一真相源
      }),
    }
  )
);
