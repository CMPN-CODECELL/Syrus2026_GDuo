'use client';
import { useState, useRef, KeyboardEvent } from 'react';

interface Props { onSend:(text:string)=>void; onImageUpload:(file:File)=>void; disabled:boolean; }

export function ChatInput({ onSend, onImageUpload, disabled }: Props) {
  const [value, setValue]   = useState('');
  const textRef             = useRef<HTMLTextAreaElement>(null);
  const fileRef             = useRef<HTMLInputElement>(null);

  function handleSend() {
    const t = value.trim();
    if(!t||disabled) return;
    onSend(t); setValue('');
    if(textRef.current) textRef.current.style.height='';
  }
  function handleKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if(e.key==='Enter'&&!e.shiftKey) { e.preventDefault(); handleSend(); }
  }
  function handleInput() {
    if(!textRef.current) return;
    textRef.current.style.height='';
    textRef.current.style.height=`${Math.min(textRef.current.scrollHeight,110)}px`;
  }

  return (
    <div style={{ padding:'8px 14px 12px', borderTop:'1px solid var(--warm-border)', flexShrink:0 }}>
      <input type="file" accept="image/*" className="hidden" ref={fileRef} disabled={disabled}
        onChange={e=>{ const f=e.target.files?.[0]; if(f) onImageUpload(f); e.target.value=''; }} />
      <div style={{
        display:'flex', alignItems:'flex-end', gap:8,
        background:'var(--cream)', border:'1px solid var(--warm-border)',
        borderRadius:14, padding:'7px 10px', transition:'border-color 0.2s, box-shadow 0.2s',
      }}
        onFocus={()=>{}} onBlur={()=>{}}
        onFocusCapture={e=>{(e.currentTarget as HTMLDivElement).style.borderColor='var(--gold-light)';(e.currentTarget as HTMLDivElement).style.boxShadow='0 0 0 3px var(--gold-pale)';}}
        onBlurCapture={e=>{(e.currentTarget as HTMLDivElement).style.borderColor='var(--warm-border)';(e.currentTarget as HTMLDivElement).style.boxShadow='none';}}
      >
        <button id="chat-upload-btn" onClick={()=>fileRef.current?.click()} disabled={disabled} title="Upload ring image" style={{ width:30, height:30, background:'none', border:'none', cursor: disabled?'default':'pointer', color:'var(--warm-gray)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:16, transition:'color 0.15s' }}>
          <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        </button>
        <textarea ref={textRef} id="chat-input" value={value}
          onChange={e=>setValue(e.target.value)} onKeyDown={handleKey} onInput={handleInput}
          disabled={disabled} placeholder="Describe your dream ring…" rows={1}
          style={{ flex:1, background:'transparent', border:'none', outline:'none', resize:'none', fontFamily:'DM Sans,sans-serif', fontSize:13, color:'var(--brown)', lineHeight:1.5, minHeight:24, maxHeight:110 }} />
        <button id="chat-send-btn" onClick={handleSend} disabled={disabled||!value.trim()} style={{
          width:32, height:32, borderRadius:10, border:'none', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, transition:'all 0.15s',
          background: value.trim()&&!disabled ? 'var(--gold)' : 'var(--warm-border)',
          color: value.trim()&&!disabled ? 'white' : 'var(--warm-gray)',
          cursor: value.trim()&&!disabled ? 'pointer' : 'default',
          boxShadow: value.trim()&&!disabled ? '0 2px 8px rgba(184,134,11,0.25)' : 'none',
        }}>
          <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
        </button>
      </div>
      <p style={{ textAlign:'center', fontSize:9, color:'var(--warm-gray)', marginTop:4, fontWeight:300 }}>Enter to send · Shift+Enter for newline</p>
    </div>
  );
}