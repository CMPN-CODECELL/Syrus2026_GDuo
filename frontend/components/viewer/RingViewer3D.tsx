'use client';

import { Suspense, useState, useRef, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, useGLTF, Html, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { RingModel }    from './RingModel';
import { ViewControls, ViewMode } from './ViewControls';
import { useRingStore } from '@/store/ringStore';
import { useJewelryStore } from '@/store/jewelryStore';

const VIEW_BUTTONS: { mode: ViewMode; label: string; icon: string }[] = [
  { mode:'free',   label:'Free',   icon:'⟳' },
  { mode:'front',  label:'Front',  icon:'▣' },
  { mode:'top',    label:'Top',    icon:'↑' },
  { mode:'side',   label:'Side',   icon:'→' },
  { mode:'bottom', label:'Bottom', icon:'↓' },
];

function NeuralRingModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const ref = useRef<THREE.Group>(null!);
  const bbox = new THREE.Box3().setFromObject(scene);
  const size = bbox.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const scale = maxDim > 0 ? 3.0 / maxDim : 1.0;
  const center = bbox.getCenter(new THREE.Vector3());
  return (
    <group ref={ref} scale={scale}
      position={[-center.x*scale, -center.y*scale, -center.z*scale]}>
      <primitive object={scene} />
    </group>
  );
}

function GLBLoader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:10 }}>
        <div style={{ width:36, height:36, borderRadius:'50%', border:'2px solid rgba(184,134,11,0.2)', borderTopColor:'var(--gold)', animation:'spin-ring 1s linear infinite' }} />
        <p style={{ color:'var(--gold)', fontSize:11, fontWeight:500 }}>Loading {Math.round(progress)}%</p>
      </div>
    </Html>
  );
}

function SparkleOrbit() {
  const ref = useRef<THREE.PointLight>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ref.current.position.set(Math.cos(t*0.75)*3, 1.4+Math.sin(t*1.2)*0.6, Math.sin(t*0.75)*3+1.5);
    ref.current.intensity = 2.8 + Math.sin(t*3.8)*0.8;
  });
  return <pointLight ref={ref} color="#FFF8E8" intensity={2.8} distance={9} />;
}

async function generate3DFromImage(
  file: File,
  setGlbUrl: (u: string|null) => void,
  setGenerating: (v: boolean) => void,
  setError: (m: string|null) => void,
  setMeshVolume: (v: number) => void,
) {
  setGenerating(true); setError(null); setGlbUrl(null);
  const form = new FormData();
  form.append('image', file);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/generate-3d`, { method:'POST', body:form });
    if (!res.ok) { const e = await res.json().catch(()=>({detail:'Unknown error'})); throw new Error(e.detail??`HTTP ${res.status}`); }
    const blob = await res.blob();
    setGlbUrl(URL.createObjectURL(blob));
    const genId = res.headers.get('X-Generation-Id');
    if (genId) {
      try {
        const vr = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/mesh/volume/${genId}`, { method:'POST' });
        if (vr.ok) { const { volume } = await vr.json(); setMeshVolume(volume); }
      } catch {}
    }
  } catch (e: any) {
    setError(e.message ?? 'Generation failed');
  } finally {
    setGenerating(false);
  }
}

// Pill button shared style
function PillBtn({ active, violet, onClick, disabled, children }: {
  active?: boolean; violet?: boolean; onClick: () => void;
  disabled?: boolean; children: React.ReactNode;
}) {
  const base = 'px-3 py-1.5 rounded-full text-[10px] font-medium border backdrop-blur-md transition-all duration-200 uppercase tracking-widest';
  let cls = base;
  if (violet && active)      cls += ' bg-violet-50 border-violet-300 text-violet-700';
  else if (!violet && active) cls += ' bg-amber-50 border-amber-400 text-amber-800';
  else                        cls += ' bg-white/70 border-amber-200 text-amber-700 hover:border-amber-400';
  return <button onClick={onClick} disabled={disabled} className={cls} style={{ opacity: disabled?0.5:1 }}>{children}</button>;
}

export function RingViewer3D() {
  const { config, isGenerating: storeGenerating } = useRingStore();
  const { setMeshVolume } = useJewelryStore();
  const [viewMode,    setViewMode]    = useState<ViewMode>('free');
  const [glbUrl,      setGlbUrl]      = useState<string|null>(null);
  const [generating,  setGenerating]  = useState(false);
  const [error,       setError]       = useState<string|null>(null);
  const [mode,        setMode]        = useState<'procedural'|'neural'>('procedural');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setMode('neural');
    await generate3DFromImage(file, setGlbUrl, setGenerating, setError, setMeshVolume);
  }, [setMeshVolume]);

  const isGeneratingAny = generating || storeGenerating;

  return (
    <div style={{ position:'relative', width:'100%', height:'100%', borderRadius:16, overflow:'hidden', background:'#FEFAF5', border:'1px solid var(--warm-border)' }}>

      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

      <Canvas camera={{ position:[0,0.8,5.5], fov:40 }} shadows dpr={[1,2]} gl={{ antialias:true, alpha:true }}>
        {/* Warm professional jewelry lighting */}
        <ambientLight intensity={0.7} color="#FFF8F0" />
        <directionalLight position={[-3,10,7]} intensity={3.8} color="#FFFAEE"
          castShadow shadow-mapSize={[2048,2048]}
          shadow-camera-left={-6} shadow-camera-right={6}
          shadow-camera-top={6} shadow-camera-bottom={-6}
          shadow-bias={-0.0004} shadow-radius={5} />
        <directionalLight position={[6,3,-2]} intensity={1.6} color="#FFF0DC" />
        <pointLight position={[0,10,1]}   intensity={1.8} color="#FFFFFF" distance={22} />
        <pointLight position={[0,-4,3]}   intensity={0.9} color="#FFE8C0" distance={14} />
        <pointLight position={[2,-2,-8]}  intensity={3.2} color="#FFE4B0" distance={22} />
        <SparkleOrbit />

        <Suspense fallback={<GLBLoader />}>
          <Environment preset="apartment" />
          {mode==='neural' && glbUrl ? <NeuralRingModel url={glbUrl} /> : <RingModel config={config} />}
          <ContactShadows position={[0,-1.6,0]} opacity={0.28} scale={7} blur={3.5} far={4} color="#8A6840" />
        </Suspense>

        <ViewControls viewMode={viewMode} />
        {viewMode==='free' && (
          <OrbitControls target={[0,0.4,0]} enablePan={false}
            minDistance={2.5} maxDistance={9}
            enableDamping dampingFactor={0.07}
            minPolarAngle={Math.PI*0.08} maxPolarAngle={Math.PI*0.88} />
        )}
      </Canvas>

      {/* View buttons — bottom center */}
      <div style={{ position:'absolute', bottom:14, left:'50%', transform:'translateX(-50%)', display:'flex', gap:6, zIndex:10 }}>
        {VIEW_BUTTONS.map(({ mode:m, label, icon }) => (
          <button key={m} onClick={() => setViewMode(m)} style={{
            display:'flex', alignItems:'center', gap:4,
            padding:'5px 11px', borderRadius:20,
            border:'1px solid', fontSize:10, fontWeight:500,
            borderColor: viewMode===m ? 'var(--gold)' : 'var(--warm-border)',
            background: viewMode===m ? 'var(--gold-pale)' : 'rgba(255,255,255,0.8)',
            color: viewMode===m ? 'var(--brown)' : 'var(--warm-gray)',
            backdropFilter:'blur(8px)', cursor:'pointer',
            boxShadow:'0 1px 6px var(--shadow-sm)', transition:'all 0.15s',
          }}>
            <span style={{ fontSize:9 }}>{icon}</span><span>{label}</span>
          </button>
        ))}
      </div>

      {/* Mode / Neural / AR controls — top right */}
      <div style={{ position:'absolute', top:12, right:12, display:'flex', gap:6, zIndex:10 }}>
        <button onClick={() => { setMode('procedural'); setGlbUrl(null); setMeshVolume(5.0); }} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid', cursor:'pointer', backdropFilter:'blur(8px)', transition:'all 0.15s',
          borderColor: mode==='procedural' ? 'var(--gold)' : 'var(--warm-border)',
          background: mode==='procedural' ? 'var(--gold-pale)' : 'rgba(255,255,255,0.8)',
          color: mode==='procedural' ? 'var(--brown)' : 'var(--warm-gray)',
        }}>Procedural</button>
        <button onClick={() => fileInputRef.current?.click()} disabled={generating} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid', cursor: generating?'default':'pointer', backdropFilter:'blur(8px)', transition:'all 0.15s',
          borderColor: mode==='neural'&&glbUrl ? '#7C3AED' : 'var(--warm-border)',
          background: mode==='neural'&&glbUrl ? '#F5F3FF' : 'rgba(255,255,255,0.8)',
          color: mode==='neural'&&glbUrl ? '#5B21B6' : 'var(--warm-gray)',
          opacity: generating?0.5:1,
        }}>{generating ? '⟳ Generating…' : '✦ Neural 3D'}</button>
        <button onClick={() => (window as any).openTryOn?.()} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid var(--gold)', background:'var(--gold-pale)',
          color:'var(--brown)', cursor:'pointer', backdropFilter:'blur(8px)',
          display:'flex', alignItems:'center', gap:5, transition:'all 0.15s',
        }}>
          <span style={{ width:5, height:5, borderRadius:'50%', background:'var(--gold)', animation:'glow-pulse 2s infinite' }} />
          Try-On
        </button>
      </div>

      {/* Top-left badge */}
      <div style={{ position:'absolute', top:12, left:12, padding:'3px 10px', background:'rgba(255,255,255,0.8)', border:'1px solid var(--warm-border)', borderRadius:8, fontSize:9, color:'var(--warm-gray)', fontWeight:500, letterSpacing:'1.5px', textTransform:'uppercase', backdropFilter:'blur(6px)' }}>
        JewelAI 3D
      </div>

      {/* Error */}
      {error && (
        <div style={{ position:'absolute', top:50, right:12, maxWidth:200, zIndex:20, background:'#FEF2F2', border:'1px solid #FCA5A5', borderRadius:10, padding:'8px 12px' }}>
          <p style={{ color:'#B91C1C', fontSize:10, lineHeight:1.5 }}>{error}</p>
        </div>
      )}

      {/* Generating overlay */}
      {isGeneratingAny && (
        <div style={{ position:'absolute', inset:0, background:'rgba(253,249,244,0.75)', backdropFilter:'blur(6px)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', zIndex:20, borderRadius:16 }}>
          <div style={{ width:40, height:40, borderRadius:'50%', border:'2px solid var(--gold-pale)', borderTopColor:'var(--gold)', animation:'spin-ring 1s linear infinite', marginBottom:14 }} />
          <p style={{ color:'var(--brown-mid)', fontSize:13, fontWeight:500 }}>Generating 3D model…</p>
          <p style={{ color:'var(--warm-gray)', fontSize:11, marginTop:4 }}>Neural reconstruction · ~30–60s</p>
          <div style={{ marginTop:16, width:160, height:3, background:'var(--warm-border)', borderRadius:3, overflow:'hidden' }}>
            <div style={{ height:'100%', background:'linear-gradient(90deg,var(--gold-pale),var(--gold),var(--gold-pale))', backgroundSize:'200% 100%', animation:'progress 2s linear infinite', borderRadius:3 }} />
          </div>
        </div>
      )}

      <style>{`@keyframes spin-ring{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}