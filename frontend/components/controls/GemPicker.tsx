'use client';
import { useRingStore } from '@/store/ringStore';
import { RingConfig, GEM_COLORS } from '@/lib/types';

const GEMS: { value: RingConfig['gem']; label: string; origin: string }[] = [
  { value:'diamond',   label:'Diamond',   origin:'Brilliant' },
  { value:'cubic-zirconia', label:'Cubic Zirconia', origin:'Lab-grown' },
  { value:'ruby',      label:'Ruby',      origin:'Burma' },
  { value:'emerald',   label:'Emerald',   origin:'Colombia' },
  { value:'sapphire',  label:'Sapphire',  origin:'Sri Lanka' },
  { value:'amethyst',  label:'Amethyst',  origin:'Brazil' },
  { value:'topaz',     label:'Topaz',     origin:'Brazil' },
  { value:'morganite', label:'Morganite', origin:'Madagascar' },
  { value:'none',      label:'No Stone',  origin:'Plain band' },
];

const GEM_SWATCHES: Record<string, string> = {
  diamond:  'linear-gradient(135deg,#F8FCFF,#C8E0F4)',
  'cubic-zirconia': 'linear-gradient(135deg,#F8FCFF,#DDEAF5)',
  ruby:     'linear-gradient(135deg,#EE2255,#AA0022)',
  emerald:  'linear-gradient(135deg,#22BB66,#0A7733)',
  sapphire: 'linear-gradient(135deg,#2244EE,#0A1888)',
  amethyst: 'linear-gradient(135deg,#AA55EE,#6611AA)',
  topaz:    'linear-gradient(135deg,#FFBB33,#CC8800)',
  morganite:'linear-gradient(135deg,#FF9AAA,#DD3366)',
  none:     'var(--cream-2)',
};

export function GemPicker() {
  const { config, setConfig } = useRingStore();
  return (
    <div>
      <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:10 }}>Gemstone</p>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(72px,1fr))', gap:8 }}>
        {GEMS.map(({ value, label, origin }) => {
          const on = config.gem === value;
          return (
            <button key={value} id={`gem-${value}`} onClick={() => setConfig({ gem:value })} style={{
              display:'flex', flexDirection:'column', alignItems:'center', gap:5,
              padding:'8px 4px', borderRadius:10, cursor:'pointer', transition:'all 0.15s',
              border:`1px solid ${on?'var(--gold)':'var(--warm-border)'}`,
              background: on ? 'var(--gold-pale)' : 'var(--cream)',
              boxShadow: on ? '0 2px 8px rgba(184,134,11,0.15)' : 'none',
            }}>
              <div style={{
                width:24, height:24, borderRadius:'50%',
                background: GEM_SWATCHES[value] ?? 'var(--cream)',
                border:'2px solid rgba(255,255,255,0.9)',
                boxShadow: on ? `0 0 0 2px var(--gold)` : '0 1px 3px rgba(0,0,0,0.14)',
              }} />
              <span style={{ fontSize:10, fontWeight:500, color: on?'var(--brown)':'var(--brown-mid)' }}>{label}</span>
              <span style={{ fontSize:8, color:'var(--warm-gray)', textAlign:'center' }}>{origin}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
