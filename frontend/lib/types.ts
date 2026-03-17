export interface RingConfig {
    style: 'solitaire' | 'halo' | 'eternity' | 'cluster' | 'split' | 'pave';
    metal: 'gold' | 'silver' | 'platinum' | 'rose-gold' | 'blackened';
    gem: 'diamond' | 'cubic-zirconia' | 'ruby' | 'emerald' | 'sapphire' | 'amethyst' | 'topaz' | 'morganite' | 'none';
    gemShape: 'round' | 'princess' | 'emerald-cut' | 'marquise' | 'oval' | 'pear' | 'cushion';
    gemSize: number;      // 0.3 (tiny) → 1.0 (medium) → 2.2 (statement)
    bandWidth: number;    // 0.07 (thin) → 0.32 (bold)
    bandProfile: 'flat' | 'semi-flat' | 'round' | 'high-dome' | 'knife-edge';
    engraving?: string;
    ringSize?: number;
}

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
    configSnapshot?: Partial<RingConfig>;
    imageUrl?: string;
}

export interface GenerateResponse {
    glb_url: string;
    generation_id: string;
}

export interface RecognizeResponse {
    detected_components: string[];
    suggested_config: RingConfig;
}

export const DEFAULT_RING_CONFIG: RingConfig = {
    style: 'solitaire',
    metal: 'gold',
    gem: 'diamond',
    gemShape: 'round',
    gemSize: 0.65,
    bandWidth: 0.07,
    bandProfile: 'round',
};

export const METAL_COLORS: Record<RingConfig['metal'], string> = {
    gold: '#FFD700',
    silver: '#C0C0C0',
    platinum: '#E5E4E2',
    'rose-gold': '#B76E79',
    blackened: '#1a1a1a',
};

export const GEM_COLORS: Record<RingConfig['gem'], string> = {
    diamond: '#B9F2FF',
    'cubic-zirconia': '#E8F6FF',
    ruby: '#E0115F',
    emerald: '#50C878',
    sapphire: '#0F52BA',
    amethyst: '#9B59B6',
    topaz: '#FFC87C',
    morganite: '#F4A7B9',
    none: 'transparent',
};
