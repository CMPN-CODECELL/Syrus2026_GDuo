'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useHandTracking }  from '@/hooks/useHandTracking';
import { usePoseTracking }  from '@/hooks/usePoseTracking';
import { ARViewer }         from './ARViewer';
import { useRingStore }     from '@/store/ringStore';
import { useJewelryStore }  from '@/store/jewelryStore';
import { analyzeUserProfile } from '@/services/geminiService';

interface Props { isOpen: boolean; onClose: () => void; }

export const LiveTryOnModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream|null>(null);
  const { landmarks: handLandmarks, detectHands } = useHandTracking();
  const { landmarks: poseLandmarks, detectPose }  = usePoseTracking();
  const { config, glbUrl } = useRingStore();
  const { setIsAnalyzing, setUserProfile, isAnalyzing } = useJewelryStore();

  useEffect(() => {
    if(isOpen) {
      navigator.mediaDevices.getUserMedia({ video:true }).then(s => {
        setStream(s);
        if(videoRef.current) videoRef.current.srcObject = s;
      });
    } else {
      stream?.getTracks().forEach(t => t.stop());
      setStream(null);
    }
  }, [isOpen]);

  useEffect(() => {
    let id: number;
    const run = () => {
      if(videoRef.current && videoRef.current.readyState >= 2) {
        detectHands(videoRef.current);
        detectPose(videoRef.current);
      }
      id = requestAnimationFrame(run);
    };
    if(isOpen) run();
    return () => cancelAnimationFrame(id);
  }, [isOpen, detectHands, detectPose]);

  const handleAnalyze = async () => {
    if(!videoRef.current||!canvasRef.current) return;
    setIsAnalyzing(true);
    try {
      const ctx = canvasRef.current.getContext('2d');
      if(ctx) {
        ctx.drawImage(videoRef.current,0,0,640,480);
        const b64 = canvasRef.current.toDataURL('image/jpeg').split(',')[1];
        const analysis = await analyzeUserProfile(b64);
        setUserProfile(analysis);
      }
    } catch(e) { console.error('Analysis failed',e); }
    finally { setIsAnalyzing(false); }
  };

  if(!isOpen) return null;

  return (
    <div style={{ position:'fixed', inset:0, zIndex:200, display:'flex', alignItems:'center', justifyContent:'center', background:'rgba(44,26,14,0.55)', backdropFilter:'blur(6px)', padding:20 }}>
      <div style={{ position:'relative', width:'100%', maxWidth:880, background:'white', border:'1px solid var(--warm-border)', borderRadius:20, overflow:'hidden', boxShadow:'0 24px 64px rgba(44,24,16,0.25)' }}>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 22px', borderBottom:'1px solid var(--warm-border)' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:32, height:32, background:'var(--gold-pale)', border:'1px solid var(--gold-border)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, color:'var(--gold)' }}>◉</div>
            <div>
              <h3 style={{ fontFamily:'Cormorant Garamond,serif', fontSize:17, fontWeight:500, color:'var(--brown)', margin:0 }}>Virtual Try-On</h3>
              <p style={{ fontSize:10, color:'var(--warm-gray)', margin:0, fontWeight:300 }}>MediaPipe hand tracking · Live camera</p>
            </div>
          </div>
          <button onClick={onClose} style={{ width:32, height:32, background:'var(--cream)', border:'1px solid var(--warm-border)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'var(--warm-gray)', fontSize:16 }}>✕</button>
        </div>

        {/* Video area */}
        <div style={{ position:'relative', aspectRatio:'16/9', background:'#1a1008' }}>
          <video ref={videoRef} autoPlay playsInline muted style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', transform:'scaleX(-1)' }} />
          <canvas ref={canvasRef} width={640} height={480} style={{ display:'none' }} />
          <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
            <ARViewer landmarks={handLandmarks||poseLandmarks} glbUrl={glbUrl} material={config.metal} />
          </div>

          {/* Controls overlay */}
          <div style={{ position:'absolute', bottom:20, left:20, right:20, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <div style={{ display:'flex', gap:10, alignItems:'center' }}>
              <span style={{
                padding:'5px 12px', borderRadius:20, fontSize:10, fontWeight:500,
                background: handLandmarks ? 'rgba(76,175,80,0.15)' : 'rgba(255,255,255,0.1)',
                border: `1px solid ${handLandmarks ? '#4CAF50' : 'rgba(255,255,255,0.2)'}`,
                color: handLandmarks ? '#4CAF50' : 'rgba(255,255,255,0.5)',
                backdropFilter:'blur(8px)',
              }}>
                {handLandmarks ? '● Hand Detected' : '○ Detecting…'}
              </span>
            </div>
            <button onClick={handleAnalyze} disabled={isAnalyzing} style={{
              padding:'8px 20px', borderRadius:12, background:'var(--gold)', color:'white',
              border:'none', fontSize:12, fontWeight:500, cursor: isAnalyzing?'default':'pointer',
              boxShadow:'0 4px 12px rgba(184,134,11,0.3)', transition:'all 0.15s',
              opacity: isAnalyzing ? 0.6 : 1,
            }}>
              {isAnalyzing ? 'Analysing…' : 'Analyse Profile'}
            </button>
          </div>
        </div>

        {/* Status bar */}
        <div style={{ padding:'10px 22px', background:'var(--cream)', borderTop:'1px solid var(--warm-border)', display:'flex', gap:20 }}>
          {[['MediaPipe','Active'],['Resolution','720p'],['3D Model', glbUrl?'Loaded':'Waiting']].map(([l,v])=>(
            <div key={l} style={{ display:'flex', gap:6, alignItems:'center' }}>
              <span style={{ fontSize:9, color:'var(--warm-gray)', textTransform:'uppercase', letterSpacing:'1px' }}>{l}</span>
              <span style={{ fontSize:9, fontWeight:500, color: v==='Loaded'?'#4CAF50':v==='Active'?'var(--gold)':'var(--warm-gray)' }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};