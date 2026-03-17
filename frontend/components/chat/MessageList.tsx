'use client';
import { useRef, useEffect } from 'react';
import { ChatMessage } from '@/lib/types';

interface Props { messages: ChatMessage[]; isStreaming: boolean; }

function fmt(ts: number) { return new Date(ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }

export function MessageList({ messages, isStreaming }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages, isStreaming]);

  if(messages.length===0) {
    return (
      <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'24px 20px', textAlign:'center', overflow:'hidden' }}>
        <div style={{ width:52, height:52, background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:14, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, marginBottom:14 }}>◆</div>
        <h3 style={{ fontFamily:'Cormorant Garamond,serif', fontSize:17, fontWeight:500, color:'var(--brown)', margin:'0 0 6px' }}>Design your ring</h3>
        <p style={{ fontSize:12, color:'var(--warm-gray)', lineHeight:1.6, maxWidth:220, fontWeight:300 }}>Describe what you have in mind. I'll ask the right questions — nothing assumed.</p>
        <div style={{ marginTop:16, display:'flex', flexDirection:'column', gap:6, width:'100%', maxWidth:240 }}>
          {['"A classic solitaire, yellow gold"','"Rose gold halo with oval sapphire"','"Platinum eternity band"'].map(p=>(
            <div key={p} style={{ padding:'7px 12px', background:'var(--cream)', border:'1px solid var(--warm-border)', borderRadius:10, fontSize:11, color:'var(--brown-mid)', cursor:'default' }}>{p}</div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="scrollbar-thin" style={{ flex:1, overflowY:'auto', padding:'14px 16px', display:'flex', flexDirection:'column', gap:12 }}>
      {messages.map((msg, i) => (
        <div key={i} style={{ display:'flex', gap:8, flexDirection: msg.role==='user'?'row-reverse':'row' }}>
          {/* Avatar */}
          <div style={{
            width:28, height:28, borderRadius:'50%', flexShrink:0, marginTop:2,
            background: msg.role==='user' ? 'var(--gold)' : 'var(--gold-pale)',
            border:`1px solid ${msg.role==='user'?'var(--gold)':'var(--gold-border)'}`,
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:10, fontWeight:600,
            color: msg.role==='user' ? 'white' : 'var(--gold)',
          }}>{msg.role==='user' ? 'U' : '✦'}</div>

          <div style={{ maxWidth:'80%', display:'flex', flexDirection:'column', gap:3, alignItems: msg.role==='user'?'flex-end':'flex-start' }}>
            <div style={{
              padding:'9px 13px', lineHeight:1.55, whiteSpace:'pre-wrap', fontSize:13,
              borderRadius: msg.role==='user' ? '14px 14px 3px 14px' : '14px 14px 14px 3px',
              background: msg.role==='user' ? 'var(--gold)' : 'var(--cream)',
              border:`1px solid ${msg.role==='user'?'var(--gold)':'var(--warm-border)'}`,
              color: msg.role==='user' ? 'white' : 'var(--brown)',
              fontWeight: msg.role==='user' ? 400 : 300,
            }}>
              {msg.imageUrl && <img src={msg.imageUrl} alt="Uploaded" style={{ maxWidth:160, borderRadius:8, marginBottom:8, display:'block', border:'1px solid rgba(0,0,0,0.08)' }} />}
              {msg.content}
            </div>
            {msg.configSnapshot && (
              <span style={{ padding:'2px 10px', background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:20, fontSize:9, color:'var(--brown-mid)', fontWeight:500 }}>✦ Ring updated</span>
            )}
            <span style={{ fontSize:9, color:'var(--warm-gray)' }}>{fmt(msg.timestamp)}</span>
          </div>
        </div>
      ))}

      {isStreaming && (
        <div style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
          <div style={{ width:28, height:28, borderRadius:'50%', background:'var(--gold-pale)', border:'1px solid var(--gold-border)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, color:'var(--gold)', flexShrink:0 }}>✦</div>
          <div style={{ padding:'10px 14px', background:'var(--cream)', border:'1px solid var(--warm-border)', borderRadius:'14px 14px 14px 3px', display:'flex', gap:4, alignItems:'center' }}>
            {[0,1,2].map(i=><span key={i} className="typing-dot" style={{ animationDelay:`${i*0.18}s` }}/>)}
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}