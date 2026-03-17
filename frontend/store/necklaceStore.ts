import { create } from 'zustand';

export interface NecklaceConfig {
  chainType: 'cable' | 'rope' | 'box' | 'figaro' | 'snake';
  metal: 'gold' | 'white-gold' | 'rose-gold' | 'silver' | 'platinum';
  pendantGemstone: 'diamond' | 'ruby' | 'sapphire' | 'emerald' | 'amethyst' | 'topaz' | 'pearl' | 'none';
  chainLength: 'choker' | 'princess' | 'matinee' | 'opera';
  pendantSize: 'small' | 'medium' | 'large';
}

export interface NecklaceAnalysis {
  chainType: NecklaceConfig['chainType'];
  metal: NecklaceConfig['metal'];
  pendantGemstone: NecklaceConfig['pendantGemstone'];
  chainLength: NecklaceConfig['chainLength'];
  pendantSize: NecklaceConfig['pendantSize'];
  hasPendant: boolean;
  description: string;
}

interface NecklaceStore {
  config: NecklaceConfig;
  uploadedImageUrl: string | null;
  analysis: NecklaceAnalysis | null;
  isAnalyzing: boolean;
  setConfig: (config: Partial<NecklaceConfig>) => void;
  setUploadedImageUrl: (url: string | null) => void;
  setAnalysis: (analysis: NecklaceAnalysis | null) => void;
  setIsAnalyzing: (v: boolean) => void;
}

export const useNecklaceStore = create<NecklaceStore>((set) => ({
  config: {
    chainType: 'cable',
    metal: 'gold',
    pendantGemstone: 'diamond',
    chainLength: 'princess',
    pendantSize: 'medium',
  },
  uploadedImageUrl: null,
  analysis: null,
  isAnalyzing: false,
  setConfig: (partial) => set((s) => ({ config: { ...s.config, ...partial } })),
  setUploadedImageUrl: (url) => set({ uploadedImageUrl: url }),
  setAnalysis: (analysis) => set({ analysis }),
  setIsAnalyzing: (v) => set({ isAnalyzing: v }),
}));