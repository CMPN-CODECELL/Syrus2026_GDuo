'use client';
import { useState, useCallback } from 'react';
import { MessageList }  from './MessageList';
import { ChatInput }    from './ChatInput';
import { ChatMessage, RingConfig } from '@/lib/types';
import { streamChat }   from '@/lib/api';
import { useRingStore } from '@/store/ringStore';
import { useJewelryStore } from '@/store/jewelryStore';

const RING_CONFIG_REGEX = /<RING_CONFIG>([\s\S]*?)<\/RING_CONFIG>/;
const RING_DELTA_REGEX  = /<RING_DELTA>([\s\S]*?)<\/RING_DELTA>/;

function parseTag(text: string, re: RegExp): Partial<RingConfig>|null {
  const m = text.match(re);
  if(!m) return null;
  try { return JSON.parse(m[1]) as Partial<RingConfig>; } catch { return null; }
}
function stripTags(text: string): string {
  return text.replace(RING_CONFIG_REGEX,'').replace(RING_DELTA_REGEX,'').trim();
}

const QUICK_MODS = ['Make diamond oval','Change to rose gold','Add a halo','Make gem larger','Change to ruby','Thicker band'];

const USD_TO_INR = 83;
const BAND_BASE = 0.08;
const GEM_MULTS: Record<string,number>   = { diamond:1500, ruby:800, emerald:900, sapphire:750, amethyst:150, topaz:120, morganite:200, 'cubic-zirconia':60, none:0 };
const STYLE_MULTS: Record<string,number> = { solitaire:1.0, halo:1.6, eternity:2.5, cluster:2.0, split:1.1, pave:1.8 };

function parseBudgetRequest(text: string) {
  const t = text.toLowerCase();
  const hasBudgetIntent = /(budget|price|cost|under|below|less than|around|about|for|upto|up to|<=|range)/i.test(t);
  const hasCurrency = /₹|inr|rs\.?|rupee/.test(t);
  if (!hasBudgetIntent && !hasCurrency) return null;

  const norm = t.replace(/,/g, '');
  const unitFactor = (u: string) => {
    if (!u) return 1;
    if (u.startsWith('k')) return 1_000;
    if (u === 'l' || u.startsWith('lac') || u.startsWith('lakh')) return 100_000;
    if (u.startsWith('cr') || u.startsWith('crore')) return 10_000_000;
    if (u.startsWith('m')) return 1_000_000;
    return 1;
  };

  const rx = /(?:₹|inr|rs\.?)?\s*([0-9]+(?:\.[0-9]+)?)\s*(k|l|lac|lakh|crore|cr|m)?/i;
  const m = norm.match(rx);
  if (!m) return null;
  const raw = Number(m[1]);
  if (!Number.isFinite(raw)) return null;
  const factor = unitFactor((m[2] || '').toLowerCase());
  const val = raw * factor;
  if (val <= 0) return null;
  return { amount: val, currency: 'INR' };
}

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

function estimateUsd(config: RingConfig, prices: Record<string, number>, meshVolume: number) {
  const activeMetal = prices[config.metal] || 0;
  const bw = Number.isFinite(config.bandWidth) ? config.bandWidth : BAND_BASE;
  const gemSize = Number.isFinite(config.gemSize) ? config.gemSize : 0.65;
  const bandFactor = clamp(Math.pow((bw || BAND_BASE) / BAND_BASE, 1.15), 0.65, 1.75);
  const metalCost = activeMetal * meshVolume * bandFactor;
  const gemUnit = GEM_MULTS[config.gem] || 0;
  const styleMult = STYLE_MULTS[config.style] || 1.0;
  const gemCost = gemUnit * gemSize * styleMult;
  return metalCost + gemCost;
}

function diffPatch(base: RingConfig, next: RingConfig): Partial<RingConfig> {
  const patch: Partial<RingConfig> = {};
  (Object.keys(next) as (keyof RingConfig)[]).forEach((k) => {
    const a = base[k];
    const b = next[k];
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) > 1e-6) patch[k] = b;
    } else if (a !== b) {
      patch[k] = b as any;
    }
  });
  return patch;
}

function formatInr(value: number) {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function ChatPanel() {
  const { config, setConfig } = useRingStore();
  const { prices, meshVolume } = useJewelryStore();
  const [messages,    setMessages]    = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const handleSend = useCallback(async (text: string) => {
    if(isStreaming) return;
    const userMsg: ChatMessage = { role:'user', content:text, timestamp:Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);

    const budgetReq = parseBudgetRequest(text);
    if (budgetReq) {
      const targetInr = budgetReq.amount;
      const beforeUsd = estimateUsd(config as RingConfig, prices as Record<string, number>, meshVolume);
      const beforeInr = beforeUsd * USD_TO_INR;

      let updated: RingConfig = { ...(config as RingConfig) };
      const steps: string[] = [];

      const minGem = 0.35;
      const maxGem = 2.2;
      const minBand = 0.07;
      const maxBand = 0.32;

      const targetUsd = targetInr / USD_TO_INR;
      const baseUsd = beforeUsd || 1;
      const ratio = clamp(targetUsd / baseUsd, 0.2, 4.0);
      const direction = ratio >= 1 ? 'up' : 'down';
      const hasGem = updated.gem !== 'none';
      const baseGem = hasGem ? (updated.gemSize || 0.65) : minGem;
      const baseBand = updated.bandWidth || BAND_BASE;
      const scaledGem = hasGem ? clamp(baseGem * Math.pow(ratio, 0.85), minGem, maxGem) : updated.gemSize;
      const scaledBand = clamp(baseBand * Math.pow(ratio, 0.65), minBand, maxBand);

      updated = { ...updated, gemSize: hasGem ? scaledGem : updated.gemSize, bandWidth: scaledBand };

      let guard = 0;
      while (guard < 50) {
        const nowUsd = estimateUsd(updated, prices as Record<string, number>, meshVolume);
        if (Math.abs(nowUsd - targetUsd) / targetUsd < 0.04) break;
        if (nowUsd > targetUsd) {
          const nextGem = hasGem ? clamp(updated.gemSize - 0.05, minGem, maxGem) : updated.gemSize;
          const nextBand = clamp(updated.bandWidth - 0.005, minBand, maxBand);
          if (nextGem === updated.gemSize && nextBand === updated.bandWidth) break;
          updated = { ...updated, gemSize: nextGem, bandWidth: nextBand };
        } else {
          const nextGem = hasGem ? clamp(updated.gemSize + 0.05, minGem, maxGem) : updated.gemSize;
          const nextBand = clamp(updated.bandWidth + 0.005, minBand, maxBand);
          if (nextGem === updated.gemSize && nextBand === updated.bandWidth) break;
          updated = { ...updated, gemSize: nextGem, bandWidth: nextBand };
        }
        guard += 1;
      }

      if (updated.gemSize !== config.gemSize) steps.push(`gem size: ${config.gemSize.toFixed(2)} → ${updated.gemSize.toFixed(2)}`);
      if (updated.bandWidth !== config.bandWidth) steps.push(`band width: ${config.bandWidth.toFixed(2)} → ${updated.bandWidth.toFixed(2)}`);

      const afterUsd = estimateUsd(updated, prices as Record<string, number>, meshVolume);
      const afterInr = afterUsd * USD_TO_INR;
      const patch = diffPatch(config as RingConfig, updated);

      if (Object.keys(patch).length > 0) setConfig(patch);

      const aMsg: ChatMessage = { role:'assistant', content:'', timestamp:Date.now() };
      setMessages(prev => [...prev, aMsg]);

      const stepsText = steps.length
        ? `Kept your metal + gemstone the same and scaled ${direction} the design to match your budget:\n${steps.map(s=>`• ${s}`).join('\n')}`
        : `Your current design already fits within ${formatInr(targetInr)}.`;
      const priceText = `\n\nEstimate: ${formatInr(beforeInr)} → ${formatInr(afterInr)} (approx.)`;
      const budgetNote = afterInr > targetInr * 1.02
        ? `\n\nClosest possible without changing metal or gemstone.`
        : '';
      const note = `\n\nPrice is an estimate based on metal rates and model volume.${budgetNote}`;

      setMessages(prev => {
        const u = [...prev];
        u[u.length-1] = { ...aMsg, content: `${stepsText}${priceText}${note}`, configSnapshot: patch };
        return u;
      });
      return;
    }

    setIsStreaming(true);
    const aMsg: ChatMessage = { role:'assistant', content:'', timestamp:Date.now() };
    setMessages(prev => [...prev, aMsg]);
    try {
      let full = '';
      for await (const chunk of streamChat(next, config)) {
        full += chunk;
        setMessages(prev => { const u=[...prev]; u[u.length-1]={...aMsg,content:stripTags(full)}; return u; });
      }
      const patch = parseTag(full, RING_CONFIG_REGEX) ?? parseTag(full, RING_DELTA_REGEX);
      if(patch) {
        setConfig(patch);
        setMessages(prev => { const u=[...prev]; u[u.length-1]={...u[u.length-1],configSnapshot:patch}; return u; });
      }
    } catch(err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      setMessages(prev => { const u=[...prev]; u[u.length-1]={...aMsg,content:`⚠ ${msg}`}; return u; });
    } finally { setIsStreaming(false); }
  }, [isStreaming, messages, config, setConfig]);

  const handleImageUpload = useCallback(async (file: File) => {
    if(isStreaming) return;
    const url = URL.createObjectURL(file);
    setMessages(prev => [...prev, { role:'user', content:`📸 Uploaded: ${file.name}`, timestamp:Date.now(), imageUrl:url }]);
    setIsStreaming(true);
    const aMsg: ChatMessage = { role:'assistant', content:'Analysing your ring…', timestamp:Date.now() };
    setMessages(prev => [...prev, aMsg]);
    try {
      const { recognizeRing } = await import('@/lib/api');
      const resp = await recognizeRing(file);
      setConfig(resp.suggested_config);
      const cleaned = (resp.detected_components||[]).map((c:string)=>c.replace(/^(CLIP|CV)\s+/,'').replace(/\[.*\]$/,'').trim()).filter((c:string)=>c&&!c.includes('pip install'));
      const parts = cleaned.length ? `\n\n**Detected:**\n${cleaned.map((c:string)=>`• ${c}`).join('\n')}` : '';
      setMessages(prev => { const u=[...prev]; u[u.length-1]={...aMsg,content:`I've matched your ring to a 3D configuration!${parts}\n\nRefine any detail — try "change to oval" or "rose gold".`,configSnapshot:resp.suggested_config}; return u; });
    } catch(err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed';
      setMessages(prev => { const u=[...prev]; u[u.length-1]={...aMsg,content:`⚠ ${msg}`}; return u; });
    } finally { setIsStreaming(false); }
  }, [isStreaming, setConfig]);

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%', background:'white' }}>
      {/* Header */}
      <div style={{ padding:'14px 18px 12px', borderBottom:'1px solid var(--warm-border)', flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:32, height:32, background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, color:'var(--gold)' }}>✦</div>
            <div>
              <p style={{ fontSize:13, fontWeight:500, color:'var(--brown)', margin:0, fontFamily:'Cormorant Garamond,serif' }}>Design Assistant</p>
              <p style={{ fontSize:10, color:'var(--warm-gray)', margin:0, fontWeight:300 }}>Powered by Claude · Nothing assumed</p>
            </div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ display:'flex', alignItems:'center', gap:5 }}>
              <div style={{ width:7, height:7, borderRadius:'50%', background:'#4CAF50' }} />
              <span style={{ fontSize:10, color:'var(--warm-gray)' }}>Online</span>
            </div>
            <button id="chat-reset-btn" onClick={() => setMessages([])} title="Clear chat" style={{ background:'none', border:'none', cursor:'pointer', color:'var(--warm-gray)', fontSize:14, padding:4 }}>↺</button>
          </div>
        </div>
      </div>

      <MessageList messages={messages} isStreaming={isStreaming} />

      {/* Quick mods */}
      {messages.length>0 && !isStreaming && (
        <div style={{ padding:'6px 14px 4px', borderTop:'1px solid var(--warm-border)', flexShrink:0 }}>
          <p style={{ fontSize:9, color:'var(--warm-gray)', letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:5, fontWeight:500 }}>Quick changes</p>
          <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
            {QUICK_MODS.map(q => (
              <button key={q} onClick={() => handleSend(q)} style={{
                padding:'3px 9px', fontSize:10, color:'var(--brown-mid)',
                border:'1px solid var(--warm-border)', borderRadius:20,
                background:'var(--cream)', cursor:'pointer', transition:'all 0.15s',
              }}>{q}</button>
            ))}
          </div>
        </div>
      )}

      <ChatInput onSend={handleSend} onImageUpload={handleImageUpload} disabled={isStreaming} />
    </div>
  );
}
