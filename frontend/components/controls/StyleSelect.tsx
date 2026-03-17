'use client';
import { useRingStore } from '@/store/ringStore';
import { RingConfig } from '@/lib/types';

const STYLES: { value: RingConfig['style']; label: string; description: string; icon: string }[] = [
  { value:'solitaire', label:'Solitaire',   description:'Classic single stone',   icon:'◆' },
  { value:'halo',      label:'Halo',        description:'Center stone with halo', icon:'⬡' },
  { value:'eternity',  label:'Eternity',    description:'Stones all around',      icon:'○' },
  { value:'cluster',   label:'Cluster',     description:'Group of stones',        icon:'✦' },
  { value:'split',     label:'Split Shank', description:'Forked band',            icon:'⟨⟩' },
  { value:'pave',      label:'Pavé',        description:'Surface-set stones',     icon:'⠿' },
];

const PROFILES: { value: RingConfig['bandProfile']; label: string }[] = [
  { value:'flat',       label:'Flat'       },
  { value:'semi-flat',  label:'Semi-flat'  },
  { value:'round',      label:'Round'      },
  { value:'high-dome',  label:'High Dome'  },
  { value:'knife-edge', label:'Knife Edge' },
];

export function StyleSelect() {
  const { config, setConfig } = useRingStore();
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
      <div>
        <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:10 }}>Ring Style</p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:8 }}>
          {STYLES.map(({ value, label, description, icon }) => {
            const on = config.style === value;
            return (
              <button key={value} id={`style-${value}`} onClick={() => setConfig({ style:value })} style={{
                display:'flex', flexDirection:'column', alignItems:'center', gap:4,
                padding:'10px 6px 8px', borderRadius:10, cursor:'pointer', transition:'all 0.15s',
                border:`1px solid ${on?'var(--gold)':'var(--warm-border)'}`,
                background: on ? 'var(--gold-pale)' : 'var(--cream)',
                boxShadow: on ? '0 2px 8px rgba(184,134,11,0.15)' : 'none',
              }}>
                <span style={{ fontSize:15, color: on?'var(--gold)':'var(--warm-gray)' }}>{icon}</span>
                <span style={{ fontSize:11, fontWeight:500, color: on?'var(--brown)':'var(--brown-mid)' }}>{label}</span>
                <span style={{ fontSize:9, color:'var(--warm-gray)', textAlign:'center', lineHeight:1.3 }}>{description}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:8 }}>Band Profile</p>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          {PROFILES.map(({ value, label }) => {
            const on = config.bandProfile === value;
            return (
              <button key={value} id={`profile-${value}`} onClick={() => setConfig({ bandProfile:value })} style={{
                padding:'5px 12px', borderRadius:20, cursor:'pointer', transition:'all 0.15s', fontSize:11,
                border:`1px solid ${on?'var(--gold)':'var(--warm-border)'}`,
                background: on ? 'var(--gold-pale)' : 'transparent',
                color: on ? 'var(--brown)' : 'var(--warm-gray)',
                fontWeight: on ? 500 : 400,
              }}>{label}</button>
            );
          })}
        </div>
      </div>
    </div>
  );
}