'use client';
import { useRingStore } from '@/store/ringStore';
import { RingConfig, METAL_COLORS } from '@/lib/types';

const METALS: { value: RingConfig['metal']; label: string; desc: string; swatch: string }[] = [
  { value:'gold',      label:'Yellow Gold', desc:'18k',   swatch:'linear-gradient(135deg,#F0C84A,#B8860B)' },
  { value:'silver',    label:'Silver',      desc:'925',   swatch:'linear-gradient(135deg,#E8E8F0,#AAAABC)' },
  { value:'platinum',  label:'Platinum',    desc:'PT950', swatch:'linear-gradient(135deg,#DCDCEC,#9090B0)' },
  { value:'rose-gold', label:'Rose Gold',   desc:'14k',   swatch:'linear-gradient(135deg,#F0A888,#C06858)' },
  { value:'blackened', label:'Black Gold',  desc:'PVD',   swatch:'linear-gradient(135deg,#444,#111)' },
];

export function MetalPicker() {
  const { config, setConfig } = useRingStore();
  return (
    <div>
      <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:12 }}>Metal</p>
      <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
        {METALS.map(({ value, label, desc, swatch }) => {
          const on = config.metal === value;
          return (
            <button key={value} id={`metal-${value}`} onClick={() => setConfig({ metal:value })} style={{
              display:'flex', alignItems:'center', gap:10, padding:'8px 14px',
              borderRadius:10, cursor:'pointer', transition:'all 0.15s',
              border:`1px solid ${on?'var(--gold)':'var(--warm-border)'}`,
              background: on ? 'var(--gold-pale)' : 'white',
              boxShadow: on ? '0 2px 8px rgba(184,134,11,0.12)' : '0 1px 3px var(--shadow-sm)',
            }}>
              <div style={{ width:26, height:26, borderRadius:'50%', background:swatch, border:'2px solid rgba(255,255,255,0.8)', boxShadow: on?'0 0 0 2px var(--gold)':'0 1px 4px rgba(0,0,0,0.18)', flexShrink:0 }} />
              <div>
                <p style={{ fontSize:12, fontWeight:500, color:'var(--brown)', margin:0 }}>{label}</p>
                <p style={{ fontSize:10, color:'var(--warm-gray)', margin:0 }}>{desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}