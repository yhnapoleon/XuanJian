/// <reference types="vite/client" />

// ════════════════════════════════════════
//  占卜类型
// ════════════════════════════════════════

export type DivinationMethod = 'meihua' | 'liuyao' | 'bazi' | 'lingqian' | 'ziwei';
export type MeihuaSubMethod = 'number' | 'time' | 'random';
export type DivinationStep = 'method-select' | 'preference' | 'question' | 'bazi-input' | 'liuyao-input' | 'ziwei-input' | 'casting' | 'liuyao-toss' | 'lingqian-draw' | 'interpreting';

export interface Preference {
  dimension: string;
  weight: number;
}

export interface HexagramResult {
  ben_gua?: any;
  hu_gua?: any;
  bian_gua?: any;
  dong_yao?: number[];
  tiyong?: any;
  [key: string]: any;
}

// ════════════════════════════════════════
//  Electron 桥接
// ════════════════════════════════════════

interface Window {
  electronAPI?: {
    platform: string;
    isDebug: boolean;
    apiBase: string;
    getLogs: () => Promise<string[]>;
    checkBackend: () => Promise<boolean>;
  };
}
