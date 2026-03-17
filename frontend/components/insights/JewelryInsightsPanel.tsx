'use client';
import React, { useEffect, useState } from 'react';
import { useJewelryStore } from '@/store/jewelryStore';
import { useRingStore }    from '@/store/ringStore';
import axios from 'axios';

const BAND_BASE = 0.08;
const GEM_MULTS: Record<string,number>   = { diamond:1500, ruby:800, emerald:900, sapphire:750, amethyst:150, topaz:120, morganite:200, 'cubic-zirconia':60, none:0 };
const STYLE_MULTS: Record<string,number> = { solitaire:1.0, halo:1.6, eternity:2.5, cluster:2.0, split:1.1, pave:1.8 };

function InfoRow({ label, value }: { label:string; value:string }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'7px 0', borderBottom:'1px solid var(--warm-border)' }}>
      <span style={{ fontSize:11, color:'var(--warm-gray)', fontWeight:400 }}>{label}</span>
      <span style={{ fontSize:11, color:'var(--brown)', fontWeight:500 }}>{value}</span>
    </div>
  );
}

export const JewelryInsightsPanel = () => {
  const { userProfile, prices, setPrices, meshVolume } = useJewelryStore();
  const { config } = useRingStore();

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
        const r = await axios.get(`${api}/api/mesh/prices`);
        setPrices(r.data);
      } catch {}
    };
    fetchPrices();
  }, [setPrices]);

  const activeMetalPrice = prices[config.metal as keyof typeof prices] || 0;
  const bandFactor = Math.min(Math.max(Math.pow((config.bandWidth || BAND_BASE) / BAND_BASE, 1.15), 0.65), 1.75);
  const effectiveVolume = meshVolume * bandFactor;
  const metalCost  = activeMetalPrice * effectiveVolume;
  const gemUnit    = GEM_MULTS[config.gem]   || 0;
  const styleMult  = STYLE_MULTS[config.style] || 1.0;
  const gemCost    = gemUnit * config.gemSize * styleMult;
  const total      = metalCost + gemCost;

  return (
    <div className="scrollbar-thin" style={{ display:'flex', flexDirection:'column', height:'100%', overflowY:'auto', background:'white' }}>
      {/* Header */}
      <div style={{ padding:'14px 18px 12px', borderBottom:'1px solid var(--warm-border)', flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:32, height:32, background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, color:'var(--gold)' }}>◈</div>
          <div>
            <p style={{ fontSize:13, fontWeight:500, color:'var(--brown)', margin:0, fontFamily:'Cormorant Garamond,serif' }}>Jewelry Insights</p>
            <p style={{ fontSize:10, color:'var(--warm-gray)', margin:0, fontWeight:300 }}>Live pricing · Style recommendations</p>
          </div>
        </div>
      </div>

      <div style={{ padding:'16px 18px', display:'flex', flexDirection:'column', gap:20 }}>

        {/* Recommendations */}
        <section>
          <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:10 }}>Smart Recommendations</p>
          {userProfile.recommendations.length > 0 ? (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {userProfile.recommendations.map((rec,i) => (
                <div key={i} style={{ padding:'10px 14px', background:'var(--cream)', border:'1px solid var(--warm-border)', borderRadius:10, fontSize:12, color:'var(--brown)', lineHeight:1.55, fontWeight:300 }}>{rec}</div>
              ))}
            </div>
          ) : (
            <div style={{ padding:'20px', background:'var(--cream)', border:'1px dashed var(--warm-border)', borderRadius:12, display:'flex', flexDirection:'column', alignItems:'center', gap:8, textAlign:'center' }}>
              <span style={{ fontSize:20 }}>📸</span>
              <p style={{ fontSize:11, color:'var(--warm-gray)', fontWeight:300 }}>Use Live Try-On to get personalised AI style recommendations</p>
            </div>
          )}
        </section>

        {/* Profile */}
        {userProfile.skinUndertone && (
          <section>
            <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:10 }}>Detected Profile</p>
            <div style={{ padding:'12px 14px', background:'var(--cream)', border:'1px solid var(--warm-border)', borderRadius:12, display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <p style={{ fontSize:9, color:'var(--warm-gray)', textTransform:'uppercase', letterSpacing:'1px', margin:'0 0 3px' }}>Undertone</p>
                <p style={{ fontSize:12, fontWeight:500, color:'var(--brown)', margin:0, textTransform:'capitalize' }}>{userProfile.skinUndertone}</p>
              </div>
              <div>
                <p style={{ fontSize:9, color:'var(--warm-gray)', textTransform:'uppercase', letterSpacing:'1px', margin:'0 0 3px' }}>Hand Shape</p>
                <p style={{ fontSize:12, fontWeight:500, color:'var(--brown)', margin:0, textTransform:'capitalize' }}>{userProfile.handShape}</p>
              </div>
            </div>
          </section>
        )}

        {/* Live Market Quote */}
        <section>
          <p style={{ fontSize:10, fontWeight:500, color:'var(--warm-gray)', letterSpacing:'1.5px', textTransform:'uppercase', marginBottom:10 }}>Live Market Quote</p>
          <div style={{ background:'var(--gold)', borderRadius:14, padding:'18px 20px', boxShadow:'0 4px 16px rgba(184,134,11,0.2)' }}>
            <p style={{ fontSize:9, fontWeight:600, color:'rgba(255,255,255,0.6)', letterSpacing:'2px', textTransform:'uppercase', margin:'0 0 4px' }}>Estimated Total</p>
            <div style={{ display:'flex', alignItems:'baseline', gap:6 }}>
              <span style={{ fontSize:28, fontWeight:700, color:'white', fontFamily:'Cormorant Garamond,serif', letterSpacing:'-0.5px' }}>${total.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</span>
              <span style={{ fontSize:11, fontWeight:600, color:'rgba(255,255,255,0.6)' }}>USD</span>
            </div>
            <div style={{ marginTop:14, paddingTop:14, borderTop:'1px solid rgba(255,255,255,0.2)' }}>
              {[
                [`Material (${config.metal})`,`$${activeMetalPrice}/g`],
                [`Gem (${config.gem})`,`$${(gemUnit*styleMult).toFixed(0)}/ct`],
                ['Est. volume',`${effectiveVolume.toFixed(2)} cm³`],
              ].map(([l,v])=>(
                <div key={l} style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                  <span style={{ fontSize:9, fontWeight:600, color:'rgba(255,255,255,0.55)', textTransform:'uppercase', letterSpacing:'0.8px' }}>{l}</span>
                  <span style={{ fontSize:10, fontWeight:700, color:'rgba(255,255,255,0.85)' }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div style={{ padding:'12px 18px', borderTop:'1px solid var(--warm-border)', marginTop:'auto' }}>
        <p style={{ fontSize:9, color:'var(--warm-gray)', textAlign:'center', fontWeight:300 }}>Prices sync with live market rates · Estimates only</p>
      </div>
    </div>
  );
};
