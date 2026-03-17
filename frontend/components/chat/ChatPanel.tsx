'use client';
import { useState, useCallback } from 'react';
import { MessageList }  from './MessageList';
import { ChatInput }    from './ChatInput';
import { ChatMessage, RingConfig } from '@/lib/types';
import { streamChat }   from '@/lib/api';
import { useRingStore } from '@/store/ringStore';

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

export function ChatPanel() {
  const { config, setConfig } = useRingStore();
  const [messages,    setMessages]    = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const handleSend = useCallback(async (text: string) => {
    if(isStreaming) return;
    const userMsg: ChatMessage = { role:'user', content:text, timestamp:Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);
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