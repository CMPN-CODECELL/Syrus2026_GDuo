'use client';
import { useRingStore } from '@/store/ringStore';

const GEM_MARKS  = [{value:0.3,label:'Tiny'},{value:0.65,label:'Small'},{value:1.0,label:'Medium'},{value:1.5,label:'Large'},{value:2.2,label:'Statement'}];
const BAND_MARKS = [{value:0.07,label:'Thin'},{value:0.14,label:'Medium'},{value:0.22,label:'Thick'},{value:0.32,label:'Bold'}];

function getGemLabel(v: number) {
  if(v<=0.4) return 'Tiny'; if(v<=0.75) return 'Small'; if(v<=1.1) return 'Medium'; if(v<=1.7) return 'Large'; return 'Statement';
}
function getBandLabel(v: number) {
  if(v<=0.09) return 'Thin'; if(v<=0.16) return 'Medium'; if(v<=0.25) return 'Thick'; return 'Bold';
}

function WarmSlider({ id, label, value, min, max, step, marks, onChange, display }: {
  id:string; label:string; value:number; min:number; max:number; step:number;
  marks:{value:number;label:string}[]; onChange:(v:number)=>void; display:string;
}) {
  const pct = ((value-min)/(max-min))*100;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <label htmlFor={id} style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase' }}>{label}</label>
        <span style={{ fontSize:12, fontWeight:500, color:'var(--gold)', fontFamily:'Cormorant Garamond,serif' }}>{display}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ width:'100%', background:`linear-gradient(to right,var(--gold) ${pct}%,var(--warm-border) ${pct}%)` }} />
      <div style={{ display:'flex', justifyContent:'space-between' }}>
        {marks.map(m => (
          <button key={m.value} onClick={() => onChange(m.value)} style={{
            fontSize:9, background:'none', border:'none', cursor:'pointer', padding:0, transition:'color 0.15s',
            color: Math.abs(value-m.value)<0.01 ? 'var(--gold)' : 'var(--warm-gray)',
            fontWeight: Math.abs(value-m.value)<0.01 ? 500 : 400,
          }}>{m.label}</button>
        ))}
      </div>
    </div>
  );
}

export function SizeSlider() {
  const { config, setConfig } = useRingStore();
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <WarmSlider id="gem-size-slider" label="Stone Size" value={config.gemSize} min={0.3} max={2.2} step={0.05} marks={GEM_MARKS} onChange={v=>setConfig({gemSize:v})} display={getGemLabel(config.gemSize)} />
      <WarmSlider id="band-width-slider" label="Band Width" value={config.bandWidth} min={0.07} max={0.32} step={0.01} marks={BAND_MARKS} onChange={v=>setConfig({bandWidth:v})} display={getBandLabel(config.bandWidth)} />
    </div>
  );
}