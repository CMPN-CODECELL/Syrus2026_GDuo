import { create } from 'zustand';
import { RingConfig, DEFAULT_RING_CONFIG } from '@/lib/types';

interface RingStore {
    config: RingConfig;
    glbUrl: string | null;
    isGenerating: boolean;
    setConfig: (config: Partial<RingConfig>) => void;
    setGlbUrl: (url: string | null) => void;
    setIsGenerating: (v: boolean) => void;
    resetConfig: () => void;
}

export const useRingStore = create<RingStore>((set) => ({
    config: DEFAULT_RING_CONFIG,
    glbUrl: null,
    isGenerating: false,
    setConfig: (partial) =>
        set((state) => ({ config: { ...state.config, ...partial } })),
    setGlbUrl: (url) => set({ glbUrl: url }),
    setIsGenerating: (v) => set({ isGenerating: v }),
    resetConfig: () => set({ config: DEFAULT_RING_CONFIG, glbUrl: null }),
}));
