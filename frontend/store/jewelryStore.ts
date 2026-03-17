import { create } from 'zustand';

interface UserProfile {
  skinUndertone: 'warm' | 'cool' | 'neutral' | null;
  handShape: string | null;
  recommendations: string[];
}

interface MarketPrices {
  gold: number;
  silver: number;
  platinum: number;
  'rose-gold': number;
  'blackened': number;
}

interface JewelryStore {
  userProfile: UserProfile;
  prices: MarketPrices;
  isAnalyzing: boolean;
  meshVolume: number;
  setUserProfile: (profile: Partial<UserProfile>) => void;
  setPrices: (prices: MarketPrices) => void;
  setIsAnalyzing: (v: boolean) => void;
  setMeshVolume: (v: number) => void;
}

export const useJewelryStore = create<JewelryStore>((set) => ({
  userProfile: {
    skinUndertone: null,
    handShape: null,
    recommendations: [],
  },
  prices: {
    gold: 75.0,
    silver: 1.0,
    platinum: 32.0,
    'rose-gold': 58.0,
    'blackened': 45.0,
  },
  isAnalyzing: false,
  meshVolume: 5.0,
  setUserProfile: (partial) =>
    set((state) => ({ userProfile: { ...state.userProfile, ...partial } })),
  setPrices: (prices) => set({ prices }),
  setIsAnalyzing: (v) => set({ isAnalyzing: v }),
  setMeshVolume: (v) => set({ meshVolume: v }),
}));
