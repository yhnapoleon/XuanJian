import { create } from 'zustand';
import type {
  DivinationStep, DivinationMethod, MeihuaSubMethod,
  HexagramResult, Preference,
} from '../types';

interface DivinationState {
  step: DivinationStep;
  method: DivinationMethod;
  subMethod: MeihuaSubMethod;
  question: string;
  params: Record<string, any>;
  preferences: Preference[];
  hexagram: HexagramResult | null;
  sessionId: string | null;
  isStreaming: boolean;

  setStep: (step: DivinationStep) => void;
  setMethod: (method: DivinationMethod) => void;
  setSubMethod: (sub: MeihuaSubMethod) => void;
  setQuestion: (q: string) => void;
  setParams: (p: Record<string, any>) => void;
  setPreferences: (p: Preference[]) => void;
  setHexagram: (h: HexagramResult) => void;
  setSessionId: (id: string) => void;
  setStreaming: (v: boolean) => void;
  reset: () => void;
}

const initialState = {
  step: 'method-select' as DivinationStep,
  method: 'meihua' as DivinationMethod,
  subMethod: 'number' as MeihuaSubMethod,
  question: '',
  params: {} as Record<string, any>,
  preferences: [
    { dimension: 'career', weight: 0.4 },
    { dimension: 'relationship', weight: 0.3 },
    { dimension: 'wealth', weight: 0.2 },
    { dimension: 'health', weight: 0.1 },
  ] as Preference[],
  hexagram: null,
  sessionId: null,
  isStreaming: false,
};

export const useDivinationStore = create<DivinationState>((set) => ({
  ...initialState,
  setStep: (step) => set({ step }),
  setMethod: (method) => set({ method }),
  setSubMethod: (subMethod) => set({ subMethod }),
  setQuestion: (question) => set({ question }),
  setParams: (params) => set({ params }),
  setPreferences: (preferences) => set({ preferences }),
  setHexagram: (hexagram) => set({ hexagram }),
  setSessionId: (sessionId) => set({ sessionId }),
  setStreaming: (isStreaming) => set({ isStreaming }),
  reset: () => set({ ...initialState, preferences: [...initialState.preferences] }),
}));
