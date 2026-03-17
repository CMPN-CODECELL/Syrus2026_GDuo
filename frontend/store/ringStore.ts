/**
 * frontend/store/ringStore.ts
 * 
 * Default bandWidth changed from 0.14 → 0.08 (thin elegant band).
 */
import { create } from 'zustand';
import { RingConfig } from '@/lib/types';

interface RingStore {
  config:       RingConfig;
  isGenerating: boolean;
  glbUrl:       string | null;
  history:      RingConfig[];
  setConfig:    (patch: Partial<RingConfig>) => void;
  resetConfig:  () => void;
  undo:         () => void;
  setGenerating:(v: boolean) => void;
  setGlbUrl:    (url: string | null) => void;
}

const DEFAULT: RingConfig = {
  style:       'solitaire',
  metal:       'gold',
  gem:         'diamond',
  gemShape:    'round',
  gemSize:     1.0,
  bandWidth:   0.08,    // ← FIXED: was 0.14, now thin & elegant
  bandProfile: 'round',
};

export const useRingStore = create<RingStore>((set) => ({
  config:       { ...DEFAULT },
  isGenerating: false,
  glbUrl:       null,
  history:      [],

  setConfig: (patch) =>
    set(state => ({
      history: [...state.history.slice(-19), state.config],
      config:  { ...state.config, ...patch },
    })),

  resetConfig: () =>
    set(state => ({
      history: [...state.history.slice(-19), state.config],
      config:  { ...DEFAULT },
    })),

  undo: () =>
    set(state => {
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1];
      return { config: prev, history: state.history.slice(0, -1) };
    }),

  setGenerating: (v) => set({ isGenerating: v }),
  setGlbUrl:     (url) => set({ glbUrl: url }),
}));