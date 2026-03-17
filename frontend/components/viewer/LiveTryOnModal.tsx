'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useHandTracking }  from '@/hooks/useHandTracking';
import { ARViewer }         from './ARViewer';
import { useRingStore }     from '@/store/ringStore';
import { useJewelryStore }  from '@/store/jewelryStore';
import { analyzeUserProfile } from '@/services/geminiService';

interface Props { isOpen: boolean; onClose: () => void; }

export const LiveTryOnModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream|null>(null);
  const { landmarks: handLandmarks, detectHands } = useHandTracking();
  const { config, glbUrl } = useRingStore();
  const { setIsAnalyzing, setUserProfile, isAnalyzing } = useJewelryStore();
  const [tryOnActive, setTryOnActive] = useState(false);
  const [showRing, setShowRing] = useState(false);
  const ringFingerReady = !!(handLandmarks && handLandmarks[13] && handLandmarks[14] && handLandmarks[15] && handLandmarks[16]);
  const landmarksRef = useRef<any>(null);

  useEffect(() => {
    if(isOpen) {
      navigator.mediaDevices.getUserMedia({ video:true }).then(s => {
        setStream(s);
        if(videoRef.current) videoRef.current.srcObject = s;
      });
      setTryOnActive(false);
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
      }
      if (overlayRef.current) {
        const ctx = overlayRef.current.getContext('2d');
        if (ctx) {
          const w = overlayRef.current.width;
          const h = overlayRef.current.height;
          ctx.clearRect(0, 0, w, h);
          const lm = landmarksRef.current;
          if (!tryOnActive && lm && lm.length) {
            // Draw connections
            const conn = [
              [0,1],[1,2],[2,3],[3,4],       // thumb
              [0,5],[5,6],[6,7],[7,8],       // index
              [0,9],[9,10],[10,11],[11,12],  // middle
              [0,13],[13,14],[14,15],[15,16],// ring
              [0,17],[17,18],[18,19],[19,20],// pinky
              [5,9],[9,13],[13,17]           // palm
            ];
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(0,255,180,0.6)';
            conn.forEach(([a,b]) => {
              const pa = lm[a]; const pb = lm[b];
              if (!pa || !pb) return;
              const ax = (1 - pa.x) * w;
              const ay = pa.y * h;
              const bx = (1 - pb.x) * w;
              const by = pb.y * h;
              ctx.beginPath();
              ctx.moveTo(ax, ay);
              ctx.lineTo(bx, by);
              ctx.stroke();
            });
            // Draw points
            lm.forEach((p: any, idx: number) => {
              const x = (1 - p.x) * w;
              const y = p.y * h;
              const isRing = idx >= 13 && idx <= 16;
              ctx.fillStyle = isRing ? '#FFC107' : '#00FFC8';
              ctx.beginPath();
              ctx.arc(x, y, isRing ? 5 : 3, 0, Math.PI*2);
              ctx.fill();
            });
          }
        }
      }
      id = requestAnimationFrame(run);
    };
    if(isOpen) run();
    return () => cancelAnimationFrame(id);
  }, [isOpen, detectHands, tryOnActive]);

  useEffect(() => {
    landmarksRef.current = handLandmarks;
  }, [handLandmarks]);

  useEffect(() => {
    setShowRing(tryOnActive && ringFingerReady);
  }, [tryOnActive, ringFingerReady]);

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
          <canvas ref={overlayRef} width={640} height={480} style={{ position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none' }} />
          <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
            {showRing ? (
              <ARViewer landmarks={handLandmarks} glbUrl={glbUrl} material={config.metal} config={config} />
            ) : null}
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
              <span style={{
                padding:'5px 10px', borderRadius:20, fontSize:10, fontWeight:500,
                background: ringFingerReady ? 'rgba(255,193,7,0.18)' : 'rgba(255,255,255,0.08)',
                border: `1px solid ${ringFingerReady ? '#FFC107' : 'rgba(255,255,255,0.2)'}`,
                color: ringFingerReady ? '#FFC107' : 'rgba(255,255,255,0.5)',
                backdropFilter:'blur(8px)',
              }}>
                {ringFingerReady ? 'Ring Finger: OK' : 'Ring Finger: —'}
              </span>
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handleAnalyze} disabled={isAnalyzing} style={{
                padding:'8px 20px', borderRadius:12, background:'var(--gold)', color:'white',
                border:'none', fontSize:12, fontWeight:500, cursor: isAnalyzing?'default':'pointer',
                boxShadow:'0 4px 12px rgba(184,134,11,0.3)', transition:'all 0.15s',
                opacity: isAnalyzing ? 0.6 : 1,
              }}>
              {isAnalyzing ? 'Analysing…' : 'Analyse Profile'}
            </button>
            <button
              onClick={() => setTryOnActive(true)}
              disabled={!ringFingerReady}
              style={{
                padding:'8px 20px', borderRadius:12, background: ringFingerReady ? 'var(--brown)' : 'rgba(255,255,255,0.2)',
                color: ringFingerReady ? 'white' : 'rgba(255,255,255,0.6)',
                border:'1px solid rgba(255,255,255,0.25)', fontSize:12, fontWeight:500,
                cursor: ringFingerReady ? 'pointer' : 'default',
                boxShadow: ringFingerReady ? '0 4px 12px rgba(44,24,16,0.35)' : 'none',
              }}
            >
              Try Now
            </button>
            </div>
          </div>
        </div>

        {/* Status bar */}
        <div style={{ padding:'10px 22px', background:'var(--cream)', borderTop:'1px solid var(--warm-border)', display:'flex', gap:20 }}>
          {[['MediaPipe','Active'],['Resolution','720p'],['3D Model', glbUrl ? 'Loaded' : 'Procedural']].map(([l,v])=>(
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
