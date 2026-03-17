'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import { ChatPanel }            from '@/components/chat/ChatPanel';
import { MetalPicker }          from '@/components/controls/MetalPicker';
import { GemPicker }            from '@/components/controls/GemPicker';
import { SizeSlider }           from '@/components/controls/SizeSlider';
import { StyleSelect }          from '@/components/controls/StyleSelect';
import { useRingStore }         from '@/store/ringStore';
import { LiveTryOnModal }       from '@/components/viewer/LiveTryOnModal';
import { JewelryInsightsPanel } from '@/components/insights/JewelryInsightsPanel';

const RingViewer = dynamic(
  () => import('@/components/viewer/RingViewer3D').then(m => m.RingViewer3D),
  { ssr: false, loading: () => <ViewerSkeleton /> }
);

function ViewerSkeleton() {
  return (
    <div style={{ width:'100%', height:'100%', minHeight:400, borderRadius:16, background:'#FEFAF5', border:'1px solid var(--warm-border)', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
      <div style={{ width:40, height:40, borderRadius:'50%', border:'2px solid var(--gold-pale)', borderTopColor:'var(--gold)', animation:'spin-ring 1s linear infinite' }} />
      <p style={{ color:'var(--warm-gray)', fontSize:12 }}>Loading 3D viewer…</p>
    </div>
  );
}

type ControlTab   = 'style' | 'metal' | 'gem' | 'size';
type RightTab     = 'chat' | 'insights';

const CTRL_TABS: { id: ControlTab; label: string }[] = [
  { id:'style', label:'Style' }, { id:'metal', label:'Metal' },
  { id:'gem',   label:'Gem'   }, { id:'size',  label:'Size'  },
];

export default function Home() {
  const { config, resetConfig } = useRingStore();
  const [activeTab,   setActiveTab]   = useState<ControlTab>('style');
  const [rightTab,    setRightTab]    = useState<RightTab>('chat');
  const [isTryOnOpen, setTryOnOpen]   = useState(false);

  useEffect(() => {
    (window as any).openTryOn = () => setTryOnOpen(true);
    return () => { delete (window as any).openTryOn; };
  }, []);

  return (
    <div style={{ height:'100vh', display:'flex', flexDirection:'column', background:'var(--cream)', overflow:'hidden' }}>

      {/* ── TOPBAR ── */}
      <header style={{
        height:60, flexShrink:0,
        background:'white',
        borderBottom:'1px solid var(--warm-border)',
        boxShadow:'0 1px 8px var(--shadow-sm)',
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 28px', zIndex:50,
      }}>
        {/* Brand */}
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:34, height:34, background:'var(--gold)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', color:'white', fontSize:15, boxShadow:'0 2px 8px rgba(184,134,11,0.3)' }}>◆</div>
          <div>
            <span style={{ fontFamily:'Cormorant Garamond,serif', fontSize:22, fontWeight:500, color:'var(--brown)', letterSpacing:'0.4px' }}>JewelAI</span>
            <span style={{ fontSize:9, color:'var(--warm-gray)', letterSpacing:'2.5px', textTransform:'uppercase', marginLeft:8, fontWeight:400 }}>Jewelry Atelier</span>
          </div>
        </div>

        {/* Config pill */}
        <div style={{ display:'flex', gap:6, alignItems:'center' }}>
          {(['style','metal','gem'] as const).map(k => (
            <span key={k} style={{ padding:'3px 10px', background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:20, fontSize:10, color:'var(--brown-mid)', fontWeight:500 }}>
              {config[k]}
            </span>
          ))}
        </div>

        {/* Actions */}
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          <button onClick={() => setTryOnOpen(true)} style={{
            padding:'7px 16px', borderRadius:10,
            background:'var(--gold)', color:'white',
            border:'none', fontSize:12, fontWeight:500,
            cursor:'pointer', boxShadow:'0 2px 10px rgba(184,134,11,0.25)',
            display:'flex', alignItems:'center', gap:6, transition:'all 0.15s',
          }}>
            <span style={{ width:6, height:6, borderRadius:'50%', background:'white', opacity:0.8, animation:'glow-pulse 2s infinite' }} />
            Live Try-On
          </button>
          <button onClick={resetConfig} style={{
            padding:'7px 14px', borderRadius:10,
            border:'1px solid var(--warm-border)', background:'transparent',
            color:'var(--warm-gray)', fontSize:11, fontWeight:500, cursor:'pointer',
            transition:'all 0.15s',
          }}>Reset</button>
        </div>
      </header>

      {/* ── MAIN GRID ── */}
      <main style={{ flex:1, display:'grid', gridTemplateColumns:'1fr 360px', gap:0, overflow:'hidden', minHeight:0 }}>

        {/* LEFT: Viewer + Controls */}
        <div style={{ display:'flex', flexDirection:'column', overflow:'hidden', borderRight:'1px solid var(--warm-border)' }}>

          {/* Product label strip */}
          <div style={{ padding:'10px 24px 8px', background:'white', borderBottom:'1px solid var(--warm-border)', display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 }}>
            <div>
              <h1 style={{ fontFamily:'Cormorant Garamond,serif', fontSize:19, fontWeight:500, color:'var(--brown)', letterSpacing:'0.3px' }}>
                {config.style.charAt(0).toUpperCase()+config.style.slice(1)} Ring
              </h1>
              <p style={{ fontSize:11, color:'var(--warm-gray)', fontWeight:300, marginTop:1 }}>
                {config.metal.replace('-',' ')} &middot; {config.gem} &middot; {config.gemSize.toFixed(1)}× &middot; {config.bandProfile}
              </p>
            </div>
            <span style={{ padding:'3px 12px', background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:20, fontSize:10, color:'var(--brown-mid)', fontWeight:500 }}>AI Generated</span>
          </div>

          {/* 3D Hero */}
          <div style={{ flex:1, minHeight:0, padding:'16px 20px 0', background:'var(--cream-2)' }}>
            <RingViewer />
          </div>

          {/* Controls */}
          <div style={{ background:'white', borderTop:'1px solid var(--warm-border)', flexShrink:0 }}>
            {/* Tabs */}
            <div style={{ display:'flex', padding:'8px 20px 0', gap:2, borderBottom:'1px solid var(--warm-border)' }}>
              {CTRL_TABS.map(({ id, label }) => (
                <button key={id} id={`tab-${id}`} onClick={() => setActiveTab(id)} style={{
                  padding:'6px 16px',
                  borderRadius:'8px 8px 0 0',
                  border:'1px solid', borderBottom:'none',
                  borderColor: activeTab===id ? 'var(--warm-border)' : 'transparent',
                  background: activeTab===id ? 'var(--cream)' : 'transparent',
                  color: activeTab===id ? 'var(--brown)' : 'var(--warm-gray)',
                  fontSize:12, fontWeight: activeTab===id ? 500 : 400,
                  cursor:'pointer', transition:'all 0.15s', letterSpacing:'0.4px',
                }}>{label}</button>
              ))}
              <div style={{ marginLeft:'auto', display:'flex', alignItems:'flex-end', paddingBottom:6 }}>
                <span style={{ fontSize:9, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', fontWeight:400 }}>Real-time customisation</span>
              </div>
            </div>
            {/* Tab content */}
            <div style={{ padding:'16px 20px 18px', minHeight:160 }}>
              {activeTab==='style' && <StyleSelect />}
              {activeTab==='metal' && <MetalPicker />}
              {activeTab==='gem'   && <GemPicker   />}
              {activeTab==='size'  && <SizeSlider  />}
            </div>
          </div>
        </div>

        {/* RIGHT: Chat / Insights */}
        <div style={{ display:'flex', flexDirection:'column', background:'white', overflow:'hidden' }}>
          {/* Panel tabs */}
          <div style={{ display:'flex', borderBottom:'1px solid var(--warm-border)', flexShrink:0, padding:'8px 12px 0', gap:4 }}>
            {(['chat','insights'] as RightTab[]).map(t => (
              <button key={t} onClick={() => setRightTab(t)} style={{
                flex:1, padding:'7px 0',
                borderRadius:'8px 8px 0 0',
                border:'1px solid', borderBottom:'none',
                borderColor: rightTab===t ? 'var(--warm-border)' : 'transparent',
                background: rightTab===t ? 'var(--cream)' : 'transparent',
                color: rightTab===t ? 'var(--brown)' : 'var(--warm-gray)',
                fontSize:11, fontWeight: rightTab===t ? 500 : 400,
                cursor:'pointer', letterSpacing:'0.8px', textTransform:'uppercase',
                transition:'all 0.15s',
              }}>{t==='chat' ? '✦ Assistant' : '◈ Insights'}</button>
            ))}
          </div>

          <div style={{ flex:1, overflow:'hidden', minHeight:0 }}>
            {rightTab==='chat' ? <ChatPanel /> : <JewelryInsightsPanel />}
          </div>
        </div>
      </main>

      <LiveTryOnModal isOpen={isTryOnOpen} onClose={() => setTryOnOpen(false)} />
    </div>
  );
}
