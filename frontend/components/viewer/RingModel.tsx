'use client';

import * as THREE from 'three';
import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RingConfig, METAL_COLORS, GEM_COLORS } from '@/lib/types';

interface RingModelProps { config: RingConfig; spin?: boolean; arMode?: boolean; gemBoost?: number; }

// ── Gem colors with strong fallbacks ─────────────────────────────────────────
const GEM_COLOR_MAP: Record<string, string> = {
  diamond:   '#E8F6FF',
  'cubic-zirconia': '#E8F6FF',
  ruby:      '#CC1133',
  emerald:   '#0D8844',
  sapphire:  '#1133BB',
  amethyst:  '#8833CC',
  topaz:     '#DDAA00',
  morganite: '#DD6688',
  none:      '#E8F6FF',
};

const GEM_EMISSIVE: Record<string, string> = {
  diamond:   '#AACCFF',
  'cubic-zirconia': '#AACCFF',
  ruby:      '#880011',
  emerald:   '#005522',
  sapphire:  '#001177',
  amethyst:  '#551188',
  topaz:     '#886600',
  morganite: '#882244',
  none:      '#000000',
};

// ── Gem geometry — GIA brilliant cut ─────────────────────────────────────────
function Gem({ size, mat, glowMat, px=0, py=0, pz=0, ry=0, shape='round' }: {
  size: number; mat: THREE.Material; glowMat: THREE.Material;
  px?: number; py?: number; pz?: number; ry?: number; shape?: string;
}) {
  const SEG = shape==='princess'||shape==='emerald-cut' ? 4
            : shape==='cushion' ? 8 : 32;

  const tR=size*0.530, gR=size, cH=size*0.155, pvH=size*0.431, gH=size*0.018;

  // Per-shape XZ stretch
  const SX = shape==='oval'?0.72 : shape==='marquise'?0.48 : shape==='pear'?0.72
           : shape==='emerald-cut'?0.68 : 1;
  const SZ = shape==='oval'?1.24 : shape==='marquise'?1.58 : shape==='pear'?1.38
           : shape==='emerald-cut'?1.32 : 1;

  return (
    <group position={[px,py,pz]} rotation={[0,ry,0]} scale={[SX,1,SZ]}>
      {/* Outer glow sphere — always visible regardless of lighting */}
      <mesh material={glowMat}>
        <sphereGeometry args={[gR*0.88, 16, 12]}/>
      </mesh>
      {/* Table face */}
      <mesh material={mat} castShadow receiveShadow
        position={[0,gH/2+cH,0]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[tR*0.96,SEG]}/>
      </mesh>
      {/* Crown frustum */}
      <mesh material={mat} castShadow receiveShadow position={[0,gH/2+cH/2,0]}>
        <cylinderGeometry args={[tR,gR,cH,SEG,1,false]}/>
      </mesh>
      {/* Star facets */}
      <mesh material={mat} castShadow receiveShadow
        position={[0,gH/2+cH*1.08,0]} rotation={[Math.PI,0,0]}>
        <coneGeometry args={[tR*0.76,cH*0.20,SEG,1,false]}/>
      </mesh>
      {/* Girdle */}
      <mesh material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[gR,gR,gH,SEG*2,1,false]}/>
      </mesh>
      {/* Pavilion */}
      <mesh material={mat} castShadow receiveShadow
        position={[0,-(gH/2+pvH/2),0]} rotation={[Math.PI,0,0]}>
        <coneGeometry args={[gR,pvH,SEG,1,false]}/>
      </mesh>
      {/* Culet */}
      <mesh material={mat} position={[0,-(gH/2+pvH),0]}>
        <sphereGeometry args={[size*0.016,8,8]}/>
      </mesh>
    </group>
  );
}

function Prong({ mat, a, r, y0, y1, thick }: {
  mat:THREE.Material; a:number; r:number; y0:number; y1:number; thick:number;
}) {
  const h=y1-y0, cx=Math.cos(a), cz=Math.sin(a), lean=0.10;
  return (
    <>
      <mesh material={mat} castShadow
        position={[cx*(r-lean*0.6),y0+h*0.52,cz*(r-lean*0.6)]}
        rotation={[-cz*0.18,0,cx*0.18]}>
        <cylinderGeometry args={[thick*0.44,thick,h,8]}/>
      </mesh>
      <mesh material={mat} castShadow
        position={[cx*(r-lean*1.5),y1+thick*0.24,cz*(r-lean*1.5)]}>
        <sphereGeometry args={[thick*0.66,10,10]}/>
      </mesh>
    </>
  );
}

function ShoulderPave({ mat, glowMat, side, bw }: {
  mat:THREE.Material; glowMat:THREE.Material; side:number; bw:number;
}) {
  return (
    <>
      {[0.26,0.50,0.72].map((t,i) => {
        const a=side*(0.14+t*0.22);
        return (
          <Gem key={i} size={bw*0.22} mat={mat} glowMat={glowMat}
            px={Math.cos(a)} py={bw*0.88} pz={Math.sin(a)} shape="round"/>
        );
      })}
    </>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
export function RingModel({ config, spin = true, arMode = false, gemBoost = 1 }: RingModelProps) {
  const groupRef = useRef<THREE.Group>(null!);

  const metalColor = METAL_COLORS[config.metal] ?? '#D4A840';
  const gemKey     = config.gem as string;
  const gemColor   = GEM_COLOR_MAP[gemKey] ?? '#E8F6FF';
  const gemEmissive= GEM_EMISSIVE[gemKey]  ?? '#334455';

  const mProps = useMemo(() => {
    switch(config.metal) {
      case 'platinum':  return {metalness:0.96,roughness:0.04};
      case 'silver':    return {metalness:0.98,roughness:0.02};
      case 'blackened': return {metalness:0.82,roughness:0.22};
      case 'rose-gold': return {metalness:0.95,roughness:0.05};
      default:          return {metalness:0.96,roughness:0.04};
    }
  },[config.metal]);

  const bandMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(metalColor),
    metalness: mProps.metalness, roughness: mProps.roughness,
    clearcoat: 0.60, clearcoatRoughness: 0.05,
    envMapIntensity: 4.0, reflectivity: 1.0,
  }),[metalColor,mProps]);

  const settingMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(metalColor),
    metalness: mProps.metalness, roughness: mProps.roughness+0.04,
    clearcoat: 0.40, clearcoatRoughness: 0.08,
    envMapIntensity: 3.0,
  }),[metalColor,mProps]);

  // ── Main gem material — reduced transmission so it's ALWAYS visible ──────
  // transmission 0.55 (not 0.97) — gem shows clear color + sparkle + some transparency
  // emissiveIntensity 0.35 ensures it glows even without perfect HDR
  const gemMat = useMemo(() => {
    if(config.gem==='none') return null;
    const isDiamond = config.gem==='diamond' || config.gem==='cubic-zirconia';
    return new THREE.MeshPhysicalMaterial({
      color:              new THREE.Color(gemColor),
      metalness:          0.0,
      roughness:          arMode ? 0.05 : 0.0,
      transmission:       isDiamond ? (arMode ? 0.55 : 0.55) : (arMode ? 0.40 : 0.45),
      thickness:          arMode ? 1.0 : 1.8,
      ior:                isDiamond ? 2.42 : 1.76,
      clearcoat:          1.0,
      clearcoatRoughness: arMode ? 0.08 : 0.0,
      transparent:        false,   // NOT transparent — use transmission only
      envMapIntensity:    arMode ? 6.5 : 6.0,
      emissive:           new THREE.Color(gemEmissive),
      emissiveIntensity:  arMode ? 0.55 : 0.35,    // guaranteed visible glow
      side:               THREE.DoubleSide,
    });
  },[gemColor,gemEmissive,config.gem,arMode]);

  // ── Inner glow sphere — the key "always visible" layer ───────────────────
  // This is a simple emissive sphere slightly smaller than the gem geometry.
  // It guarantees the gem is ALWAYS visible regardless of lighting/transmission.
  const glowMat = useMemo(() => {
    if(config.gem==='none') return new THREE.MeshBasicMaterial({ visible:false });
    return new THREE.MeshBasicMaterial({
      color: new THREE.Color(gemColor),
      transparent: true,
      opacity: config.gem==='diamond' ? (arMode ? 0.45 : 0.18) : (arMode ? 0.55 : 0.30),
    });
  },[gemColor,config.gem,arMode]);

  useEffect(() => {
    if(!groupRef.current) return;
    if(!arMode) {
      groupRef.current.scale.set(0.88,0.88,0.88);
    }
  },[config, arMode]);

  useFrame((_s,dt) => {
    if(!groupRef.current) return;
    if(spin && !arMode) {
      groupRef.current.rotation.y += dt * 0.20;
      groupRef.current.scale.lerp(new THREE.Vector3(1,1,1), 0.14);
    }
  });

  const bw     = Math.max(config.bandWidth ?? 0.08, 0.04);
  const gs     = (config.gemSize ?? 1.0) * gemBoost;
  const hasGem = config.gem !== 'none' && gemMat !== null;
  const shape  = config.gemShape ?? 'round';

  const Band = ({ w=1 }:{ w?:number }) => (
    <mesh material={bandMat} castShadow receiveShadow>
      <torusGeometry args={[1, bw*w, 36, 256]}/>
    </mesh>
  );

  // ── SOLITAIRE ─────────────────────────────────────────────────────────────
  const Solitaire = () => {
    const gemR   = gs*0.30;
    // gemY: above the band top + gallery height
    const gemY   = 1.0 + bw + gemR*0.22 + 0.26;
    const prongR = gemR*1.08;
    const crownY = gemY + gemR*0.155;
    return (
      <>
        <Band/>
        {/* 4 cathedral columns */}
        {[0,Math.PI*.5,Math.PI,Math.PI*1.5].map((a,i)=>(
          <mesh key={i} material={settingMat} castShadow
            position={[Math.cos(a)*bw*0.72,1.0+bw+0.10,Math.sin(a)*bw*0.72]}>
            <cylinderGeometry args={[bw*0.24,bw*0.40,0.22,8]}/>
          </mesh>
        ))}
        {/* Seat plate */}
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.001,0]}>
          <cylinderGeometry args={[prongR*0.78,prongR*0.85,0.020,36]}/>
        </mesh>
        {/* Girdle bezel collar */}
        <mesh material={settingMat} castShadow
          position={[0,gemY,0]} rotation={[Math.PI/2,0,0]}>
          <torusGeometry args={[gemR*1.02,bw*0.22,10,40]}/>
        </mesh>
        {/* 6 prongs */}
        {Array.from({length:6}).map((_,i)=>(
          <Prong key={i} mat={settingMat}
            a={(i/6)*Math.PI*2} r={prongR}
            y0={1.0+bw+0.12} y1={crownY+0.028}
            thick={bw*0.42}/>
        ))}
        {hasGem&&<>
          <ShoulderPave mat={gemMat!} glowMat={glowMat} side={1}  bw={bw}/>
          <ShoulderPave mat={gemMat!} glowMat={glowMat} side={-1} bw={bw}/>
          <Gem size={gemR} mat={gemMat!} glowMat={glowMat}
            px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape}/>
        </>}
      </>
    );
  };

  // ── HALO ──────────────────────────────────────────────────────────────────
  const Halo = () => {
    const gemR=gs*0.26, gemY=1.0+bw+gemR*0.22+0.24;
    const haloR=gemR*1.65, mini=gemR*0.120, crownY=gemY+gemR*0.155;
    return (
      <>
        <Band/>
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.10,0]}>
          <cylinderGeometry args={[bw*0.55,bw*0.88,0.20,16]}/>
        </mesh>
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.20,0]}>
          <cylinderGeometry args={[haloR*1.12,haloR*1.12,0.048,48]}/>
        </mesh>
        <mesh material={settingMat} castShadow
          position={[0,gemY,0]} rotation={[Math.PI/2,0,0]}>
          <torusGeometry args={[gemR*1.02,bw*0.22,10,40]}/>
        </mesh>
        {Array.from({length:4}).map((_,i)=>(
          <Prong key={i} mat={settingMat}
            a={(i/4)*Math.PI*2+Math.PI/4} r={gemR*1.08}
            y0={1.0+bw+0.20} y1={crownY+0.015} thick={bw*0.38}/>
        ))}
        {hasGem&&<>
          <Gem size={gemR} mat={gemMat!} glowMat={glowMat}
            px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape}/>
          {Array.from({length:18}).map((_,i)=>{
            const a=(i/18)*Math.PI*2;
            return <Gem key={i} size={mini} mat={gemMat!} glowMat={glowMat}
              px={Math.cos(a)*haloR} py={1.0+bw+0.22} pz={Math.sin(a)*haloR} shape="round"/>;
          })}
          <ShoulderPave mat={gemMat!} glowMat={glowMat} side={1}  bw={bw}/>
          <ShoulderPave mat={gemMat!} glowMat={glowMat} side={-1} bw={bw}/>
        </>}
      </>
    );
  };

  // ── ETERNITY ──────────────────────────────────────────────────────────────
  const Eternity = () => (
    <>
      <Band w={1.28}/>
      {hasGem&&Array.from({length:18}).map((_,i)=>{
        const a=(i/18)*Math.PI*2, R=1.0+bw*0.26;
        return <Gem key={i} size={bw*0.55} mat={gemMat!} glowMat={glowMat}
          px={Math.cos(a)*R} py={Math.sin(a)*R} pz={0}
          ry={a+Math.PI/2} shape={shape}/>;
      })}
    </>
  );

  // ── CLUSTER ───────────────────────────────────────────────────────────────
  const Cluster = () => {
    const gemY=1.0+bw+0.22;
    return (
      <>
        <Band/>
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.04,0]}>
          <cylinderGeometry args={[gs*0.52,gs*0.48,0.08,7]}/>
        </mesh>
        {hasGem&&<>
          <Gem size={gs*0.22} mat={gemMat!} glowMat={glowMat}
            px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape}/>
          {Array.from({length:6}).map((_,i)=>{
            const a=(i/6)*Math.PI*2;
            return <Gem key={`c${i}`} size={gs*0.110} mat={gemMat!} glowMat={glowMat}
              px={Math.cos(a)*gs*0.38} py={gemY-gs*0.06} pz={Math.sin(a)*gs*0.38}/>;
          })}
          {Array.from({length:8}).map((_,i)=>{
            const a=(i/8)*Math.PI*2+Math.PI/8;
            return <Gem key={`o${i}`} size={gs*0.070} mat={gemMat!} glowMat={glowMat}
              px={Math.cos(a)*gs*0.54} py={gemY-gs*0.10} pz={Math.sin(a)*gs*0.54}/>;
          })}
        </>}
      </>
    );
  };

  // ── SPLIT SHANK ───────────────────────────────────────────────────────────
  const SplitShank = () => {
    const gemR=gs*0.28, gemY=1.0+bw+gemR*0.22+0.32, crownY=gemY+gemR*0.155;
    return (
      <>
        {[-1,1].map(s=>(
          <mesh key={s} material={bandMat} castShadow receiveShadow
            rotation={[0,s*0.12,0]}>
            <torusGeometry args={[1,bw*0.78,28,180]}/>
          </mesh>
        ))}
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.04,0]}>
          <sphereGeometry args={[bw*1.10,18,18]}/>
        </mesh>
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.22,0]}>
          <cylinderGeometry args={[bw*0.60,bw*0.96,0.24,14]}/>
        </mesh>
        {hasGem&&<>
          {Array.from({length:4}).map((_,i)=>(
            <Prong key={i} mat={settingMat}
              a={(i/4)*Math.PI*2+Math.PI/4} r={gemR*1.08}
              y0={1.0+bw+0.30} y1={crownY+0.015} thick={bw*0.40}/>
          ))}
          <Gem size={gemR} mat={gemMat!} glowMat={glowMat}
            px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape}/>
        </>}
      </>
    );
  };

  // ── PAVÉ ──────────────────────────────────────────────────────────────────
  const Pave = () => (
    <>
      <Band w={1.50}/>
      {hasGem&&<>
        {[-1,1].map(row=>Array.from({length:24}).map((_,i)=>{
          const a=(i/24)*Math.PI*2, R=1+bw*row*0.38;
          return <Gem key={`${row}_${i}`} size={bw*0.28} mat={gemMat!} glowMat={glowMat}
            px={Math.cos(a)*R} py={Math.sin(a)*R} pz={bw*row*0.52}
            ry={a+Math.PI/2} shape={shape}/>;
        }))}
        <Gem size={gs*0.20} mat={gemMat!} glowMat={glowMat}
          px={0} py={1.0+bw*1.50+gs*0.20} pz={0}
          ry={Math.PI/4} shape={shape}/>
      </>}
    </>
  );

  return (
    <group ref={groupRef} rotation={[-0.22,0,0]}>
      {config.style==='solitaire' && <Solitaire/>}
      {config.style==='halo'      && <Halo/>}
      {config.style==='eternity'  && <Eternity/>}
      {config.style==='cluster'   && <Cluster/>}
      {config.style==='split'     && <SplitShank/>}
      {config.style==='pave'      && <Pave/>}
    </group>
  );
}

export default RingModel;
