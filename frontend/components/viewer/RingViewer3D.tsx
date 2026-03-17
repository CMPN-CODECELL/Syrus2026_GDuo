'use client';

import { Suspense, useState, useRef, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  OrbitControls, Environment, ContactShadows,
  useGLTF, Html, useProgress,
} from '@react-three/drei';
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
  const scale  = maxDim > 0 ? 3.0/maxDim : 1.0;
  const center = bbox.getCenter(new THREE.Vector3());
  return (
    <group ref={ref} scale={scale}
      position={[-center.x*scale, -center.y*scale, -center.z*scale]}>
      <primitive object={scene}/>
    </group>
  );
}

function GLBLoader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:10 }}>
        <div style={{ width:36, height:36, borderRadius:'50%', border:'2px solid rgba(184,134,11,0.2)', borderTopColor:'#B8860B', animation:'spin 1s linear infinite' }}/>
        <p style={{ color:'#B8860B', fontSize:11, fontWeight:500 }}>Loading {Math.round(progress)}%</p>
      </div>
    </Html>
  );
}

function SparkleOrbit() {
  const ref = useRef<THREE.PointLight>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // Orbit specifically around the gem position (Y≈1.4)
    ref.current.position.set(
      Math.cos(t*0.8)*2.5,
      1.4 + Math.sin(t*1.3)*0.5,
      Math.sin(t*0.8)*2.5 + 1.2,
    );
    ref.current.intensity = 4.0 + Math.sin(t*4.0)*1.2;
  });
  return <pointLight ref={ref} color="#FFF9F0" intensity={4.0} distance={7}/>;
}

// Second sparkle for more gem facet activation
function SparkleOrbit2() {
  const ref = useRef<THREE.PointLight>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + Math.PI;  // offset
    ref.current.position.set(
      Math.cos(t*0.6)*3.0,
      1.2 + Math.sin(t*0.9)*0.4,
      Math.sin(t*0.6)*3.0,
    );
    ref.current.intensity = 3.0 + Math.sin(t*3.2)*0.8;
  });
  return <pointLight ref={ref} color="#FFFFFF" intensity={3.0} distance={8}/>;
}

async function generate3DFromImage(
  file: File,
  setGlbUrl: (u:string|null)=>void,
  setGenerating: (v:boolean)=>void,
  setError: (m:string|null)=>void,
  setMeshVolume: (v:number)=>void,
) {
  setGenerating(true); setError(null); setGlbUrl(null);
  const form = new FormData();
  form.append('image', file);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/generate-3d`, {
      method:'POST', body:form,
    });
    if(!res.ok) {
      const e = await res.json().catch(()=>({detail:'Unknown error'}));
      throw new Error(e.detail??`HTTP ${res.status}`);
    }
    const blob = await res.blob();
    setGlbUrl(URL.createObjectURL(blob));
    const genId = res.headers.get('X-Generation-Id');
    if(genId) {
      try {
        const vr = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/mesh/volume/${genId}`,
          { method:'POST' }
        );
        if(vr.ok) { const { volume } = await vr.json(); setMeshVolume(volume); }
      } catch{}
    }
  } catch(e:any) {
    setError(e.message??'Generation failed');
  } finally {
    setGenerating(false);
  }
}

export function RingViewer3D() {
  const { config, setConfig, isGenerating: storeGenerating } = useRingStore();
  const { setMeshVolume } = useJewelryStore();
  const [viewMode,   setViewMode]   = useState<ViewMode>('free');
  const [glbUrl,     setGlbUrl]     = useState<string|null>(null);
  const [generating, setGenerating] = useState(false);
  const [error,      setError]      = useState<string|null>(null);
  const [mode,       setMode]       = useState<'procedural'|'neural'>('procedural');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseStoneCount = (items: string[] | undefined) => {
    if (!items) return null;
    const line = items.find((c) => c.toLowerCase().includes('stones:'));
    if (!line) return null;
    const m = line.match(/stones:\s*(\d+)/i);
    return m ? Number(m[1]) : null;
  };

  const parseGemOverride = (items: string[] | undefined) => {
    if (!items) return null;
    const joined = items.join(' ').toLowerCase();
    if (joined.includes('gem: diamond') || joined.includes('gem:diamond')) return 'diamond';
    if (joined.includes('cubic zirconia') || joined.includes('cubic-zirconia') || joined.includes('gem: cz') || joined.includes('gem:cz')) return 'cubic-zirconia';
    if (joined.includes('gem: ruby') || joined.includes('gem:ruby')) return 'ruby';
    if (joined.includes('gem: emerald') || joined.includes('gem:emerald')) return 'emerald';
    if (joined.includes('gem: sapphire') || joined.includes('gem:sapphire')) return 'sapphire';
    if (joined.includes('gem: amethyst') || joined.includes('gem:amethyst')) return 'amethyst';
    if (joined.includes('gem: topaz') || joined.includes('gem:topaz')) return 'topaz';
    if (joined.includes('gem: morganite') || joined.includes('gem:morganite')) return 'morganite';
    return null;
  };

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if(!file) return;
    e.target.value = '';
    setMode('procedural');

    try {
      const { recognizeRing } = await import('@/lib/api');
      const resp = await recognizeRing(file);
      if (resp?.suggested_config) {
        const components = resp.detected_components || [];
        const hasError = components.some((c) =>
          c.toLowerCase().includes('analysis error')
        );
        if (!hasError) {
          const cfg = resp.suggested_config;
          const stoneCount = parseStoneCount(components);
          const gemOverride = parseGemOverride(components);
          let next = { ...cfg };

          if (gemOverride) next = { ...next, gem: gemOverride as typeof cfg.gem };

          if (stoneCount !== null) {
            if (stoneCount <= 3) next = { ...next, style: 'solitaire' };
            if (stoneCount >= 12 && next.style !== 'pave') next = { ...next, style: 'eternity' };
          }

          if (next.style === 'eternity' && next.gemSize >= 0.95) {
            next = { ...next, style: 'solitaire' };
          }

          if (stoneCount !== null && stoneCount <= 3 && next.bandWidth > 0.12) {
            next = { ...next, bandWidth: 0.10 };
          }

          setConfig(next);
        }
      }
    } catch (err) {
      console.warn('Image recognition failed', err);
    }

    await generate3DFromImage(file, setGlbUrl, setGenerating, setError, setMeshVolume);
  },[setConfig, setMeshVolume]);

  const isGeneratingAny = generating || storeGenerating;

  return (
    <div style={{ position:'relative', width:'100%', height:'100%',
      borderRadius:16, overflow:'hidden',
      background:'#FEFAF5', border:'1px solid #E4D5BE' }}>

      <input ref={fileInputRef} type="file" accept="image/*"
        className="hidden" onChange={handleFileChange}/>

      <Canvas
        /**
         * CRITICAL: alpha:false so background is opaque.
         * Physical transmission materials need an opaque background
         * to render correctly — with alpha:true they become invisible.
         */
        camera={{ position:[0,3.5,4.8], fov:38, near:0.1, far:100 }}
        shadows
        dpr={[1,2]}
        gl={{ antialias:true, alpha:false, toneMapping: THREE.ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          // Aim directly at the gem position
          camera.lookAt(0, 1.0, 0);
        }}
        style={{ background:'#FEFAF5' }}
      >
        {/* ── Lighting optimised to make gems sparkle ── */}

        {/* Warm ambient — keeps band visible */}
        <ambientLight intensity={0.60} color="#FFF8F0"/>

        {/* Key light — upper-left, makes metal shine */}
        <directionalLight
          position={[-4,10,7]} intensity={4.0} color="#FFFAEE"
          castShadow
          shadow-mapSize={[2048,2048]}
          shadow-camera-left={-5} shadow-camera-right={5}
          shadow-camera-top={5}  shadow-camera-bottom={-5}
          shadow-bias={-0.0004}  shadow-radius={4}/>

        {/* Fill: cool blue from right */}
        <directionalLight position={[6,3,-2]} intensity={1.8} color="#E8F0FF"/>

        {/* Overhead: directly above gem */}
        <pointLight position={[0,8,0]} intensity={3.5} color="#FFFFFF" distance={18}/>

        {/* Rim: backlight for metal halo */}
        <pointLight position={[1,-2,-8]} intensity={4.0} color="#FFE4B0" distance={22}/>

        {/* Gem specific — aimed directly at stone zone */}
        <pointLight position={[0,2,4]} intensity={3.0} color="#FFFFFF" distance={10}/>
        <pointLight position={[-2,3,3]} intensity={2.5} color="#FFF0E0" distance={10}/>
        <pointLight position={[2,3,3]}  intensity={2.5} color="#F0F8FF" distance={10}/>

        {/* Animated sparkle orbits */}
        <SparkleOrbit/>
        <SparkleOrbit2/>

        <Suspense fallback={<GLBLoader/>}>
          {/* Studio environment — critical for IOR/reflection */}
          <Environment preset="studio" background={false}/>

          {mode==='neural' && glbUrl
            ? <NeuralRingModel url={glbUrl}/>
            : <RingModel config={config}/>
          }

          <ContactShadows
            position={[0,-1.7,0]}
            opacity={0.25} scale={7} blur={3.5} far={4}
            color="#8A6840"/>
        </Suspense>

        <ViewControls viewMode={viewMode}/>
        {viewMode==='free' && (
          <OrbitControls
            target={[0,1.0,0]}          // aim at gem, not ring center
            enablePan={false}
            minDistance={2.5} maxDistance={9}
            enableDamping dampingFactor={0.07}
            minPolarAngle={Math.PI*0.06}
            maxPolarAngle={Math.PI*0.82}/>
        )}
      </Canvas>

      {/* View buttons */}
      <div style={{ position:'absolute', bottom:14, left:'50%', transform:'translateX(-50%)',
        display:'flex', gap:6, zIndex:10 }}>
        {VIEW_BUTTONS.map(({ mode:m, label, icon }) => (
          <button key={m} onClick={() => setViewMode(m)} style={{
            display:'flex', alignItems:'center', gap:4,
            padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
            border:'1px solid', cursor:'pointer', backdropFilter:'blur(8px)',
            borderColor: viewMode===m ? '#B8860B' : '#E4D5BE',
            background: viewMode===m ? '#FBF3DC' : 'rgba(255,255,255,0.85)',
            color: viewMode===m ? '#2C1A0E' : '#8A7968',
            boxShadow:'0 1px 6px rgba(44,24,16,0.06)', transition:'all 0.15s',
          }}>
            <span style={{ fontSize:9 }}>{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Mode controls — top right */}
      <div style={{ position:'absolute', top:12, right:12, display:'flex', gap:6, zIndex:10 }}>
        <button onClick={() => { setMode('procedural'); setGlbUrl(null); setMeshVolume(5.0); }} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid', cursor:'pointer', backdropFilter:'blur(8px)',
          borderColor: mode==='procedural' ? '#B8860B' : '#E4D5BE',
          background: mode==='procedural' ? '#FBF3DC' : 'rgba(255,255,255,0.8)',
          color: mode==='procedural' ? '#2C1A0E' : '#8A7968', transition:'all 0.15s',
        }}>Procedural</button>

        <button onClick={() => fileInputRef.current?.click()} disabled={generating} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid', cursor: generating?'default':'pointer', backdropFilter:'blur(8px)',
          borderColor: mode==='neural'&&glbUrl ? '#7C3AED' : '#E4D5BE',
          background: mode==='neural'&&glbUrl ? '#F5F3FF' : 'rgba(255,255,255,0.8)',
          color: mode==='neural'&&glbUrl ? '#5B21B6' : '#8A7968',
          opacity: generating?0.5:1, transition:'all 0.15s',
        }}>{generating ? '⟳ Generating…' : '✦ Neural 3D'}</button>

        <button onClick={() => (window as any).openTryOn?.()} style={{
          padding:'5px 11px', borderRadius:20, fontSize:10, fontWeight:500,
          border:'1px solid #B8860B', background:'#FBF3DC', color:'#2C1A0E',
          cursor:'pointer', backdropFilter:'blur(8px)',
          display:'flex', alignItems:'center', gap:5, transition:'all 0.15s',
        }}>
          <span style={{ width:5, height:5, borderRadius:'50%', background:'#B8860B', animation:'glow-pulse 2s infinite' }}/>
          Try-On
        </button>
      </div>

      {/* JewelAI badge */}
      <div style={{ position:'absolute', top:12, left:12, padding:'3px 10px',
        background:'rgba(255,255,255,0.85)', border:'1px solid #E4D5BE',
        borderRadius:8, fontSize:9, color:'#8A7968', fontWeight:500,
        letterSpacing:'1.5px', textTransform:'uppercase', backdropFilter:'blur(6px)' }}>
        JewelAI 3D
      </div>

      {error && (
        <div style={{ position:'absolute', top:50, right:12, maxWidth:200, zIndex:20,
          background:'#FEF2F2', border:'1px solid #FCA5A5', borderRadius:10, padding:'8px 12px' }}>
          <p style={{ color:'#B91C1C', fontSize:10, lineHeight:1.5 }}>{error}</p>
        </div>
      )}

      {isGeneratingAny && (
        <div style={{ position:'absolute', inset:0, background:'rgba(253,249,244,0.78)',
          backdropFilter:'blur(6px)', display:'flex', flexDirection:'column',
          alignItems:'center', justifyContent:'center', zIndex:20, borderRadius:16 }}>
          <div style={{ width:40, height:40, borderRadius:'50%',
            border:'2px solid #FBF3DC', borderTopColor:'#B8860B',
            animation:'spin 1s linear infinite', marginBottom:14 }}/>
          <p style={{ color:'#6B4226', fontSize:13, fontWeight:500 }}>Generating 3D model…</p>
          <p style={{ color:'#8A7968', fontSize:11, marginTop:4 }}>Neural reconstruction · ~30–60s</p>
          <div style={{ marginTop:16, width:160, height:3, background:'#E4D5BE', borderRadius:3, overflow:'hidden' }}>
            <div style={{ height:'100%', background:'linear-gradient(90deg,#FBF3DC,#B8860B,#FBF3DC)',
              backgroundSize:'200% 100%', animation:'progress 2s linear infinite', borderRadius:3 }}/>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes glow-pulse { 0%,100%{opacity:0.5} 50%{opacity:1} }
        @keyframes progress { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
      `}</style>
    </div>
  );
}
