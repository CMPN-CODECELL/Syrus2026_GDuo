'use client';

import * as THREE from 'three';
import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RingConfig, METAL_COLORS, GEM_COLORS } from '@/lib/types';

interface RingModelProps { config: RingConfig; }

// ── GIA-standard brilliant cut gem ───────────────────────────────────────────
// size = girdle radius (reference = 1.0)
function Gem({
  size, mat, px = 0, py = 0, pz = 0, ry = 0, shape = 'round',
}: {
  size: number; mat: THREE.Material;
  px?: number; py?: number; pz?: number; ry?: number; shape?: string;
}) {
  const SEG  = shape === 'princess' || shape === 'emerald-cut' ? 4
             : shape === 'cushion' ? 8 : 32;
  const tR   = size * 0.530;   // table face radius
  const gR   = size;            // girdle (widest point)
  const cH   = size * 0.146;   // crown height
  const pvH  = size * 0.431;   // pavilion depth
  const gH   = size * 0.017;   // girdle thickness

  // Directional stretch per shape
  const sx = shape === 'oval'         ? 0.72
           : shape === 'marquise'     ? 0.50
           : shape === 'pear'         ? 0.74
           : shape === 'emerald-cut'  ? 0.70 : 1;
  const sz = shape === 'oval'         ? 1.22
           : shape === 'marquise'     ? 1.55
           : shape === 'pear'         ? 1.35
           : shape === 'emerald-cut'  ? 1.30 : 1;

  return (
    <group position={[px, py, pz]} rotation={[0, ry, 0]} scale={[sx, 1, sz]}>
      {/* Flat table face */}
      <mesh material={mat} castShadow receiveShadow
        position={[0, gH/2 + cH, 0]} rotation={[-Math.PI/2, 0, 0]}>
        <circleGeometry args={[tR * 0.96, SEG]} />
      </mesh>
      {/* Crown (tapered frustum) */}
      <mesh material={mat} castShadow receiveShadow
        position={[0, gH/2 + cH/2, 0]}>
        <cylinderGeometry args={[tR, gR, cH, SEG, 1, false]} />
      </mesh>
      {/* Star facets (shallow upper cone over crown) */}
      <mesh material={mat} castShadow receiveShadow
        position={[0, gH/2 + cH * 1.07, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[tR * 0.78, cH * 0.18, SEG, 1, false]} />
      </mesh>
      {/* Girdle ring */}
      <mesh material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[gR, gR, gH, SEG * 2, 1, false]} />
      </mesh>
      {/* Pavilion (inverted cone) */}
      <mesh material={mat} castShadow receiveShadow
        position={[0, -(gH/2 + pvH/2), 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[gR, pvH, SEG, 1, false]} />
      </mesh>
      {/* Culet point */}
      <mesh material={mat} position={[0, -(gH/2 + pvH), 0]}>
        <sphereGeometry args={[size * 0.014, 8, 8]} />
      </mesh>
    </group>
  );
}

// ── Single tapered prong with claw tip ────────────────────────────────────────
function Prong({ mat, a, r, y0, y1, thick }: {
  mat: THREE.Material; a: number; r: number;
  y0: number; y1: number; thick: number;
}) {
  const h   = y1 - y0;
  const cx  = Math.cos(a);
  const cz  = Math.sin(a);
  const lean = 0.12;            // lean inward toward stone center
  return (
    <>
      {/* Shaft */}
      <mesh material={mat} castShadow
        position={[cx * (r - lean * 0.6), y0 + h * 0.52, cz * (r - lean * 0.6)]}
        rotation={[-cz * 0.18, 0, cx * 0.18]}>
        <cylinderGeometry args={[thick * 0.45, thick, h, 8]} />
      </mesh>
      {/* Claw tip */}
      <mesh material={mat} castShadow
        position={[cx * (r - lean * 1.4), y1 + thick * 0.22, cz * (r - lean * 1.4)]}>
        <sphereGeometry args={[thick * 0.65, 10, 10]} />
      </mesh>
    </>
  );
}

// ── Shoulder pavé (tiny accent stones along the band shoulders) ───────────────
function ShoulderAccents({ mat, side, bw }: {
  mat: THREE.Material; side: number; bw: number;
}) {
  return (
    <>
      {[0.28, 0.52, 0.74].map((t, i) => {
        const a  = side * (0.15 + t * 0.20);   // angle along band
        const px = Math.cos(a);
        const pz = Math.sin(a);
        const py = bw * 0.92;                   // sit on top of band
        return (
          <Gem key={i} size={bw * 0.19}
            mat={mat} px={px} py={py} pz={pz} shape="round" />
        );
      })}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
export function RingModel({ config }: RingModelProps) {
  const groupRef = useRef<THREE.Group>(null!);

  const metalColor = METAL_COLORS[config.metal] ?? '#D4A840';
  const gemColor   = config.gem !== 'none'
    ? (GEM_COLORS[config.gem] ?? '#E8F6FF') : '#E8F6FF';

  const mProps = useMemo(() => ({
    metalness:  config.metal === 'blackened' ? 0.82 : config.metal === 'silver' ? 0.97 : 0.96,
    roughness:  config.metal === 'blackened' ? 0.22 : config.metal === 'silver' ? 0.03
              : config.metal === 'platinum'  ? 0.06 : 0.04,
  }), [config.metal]);

  // High-spec PBR metal
  const bandMat = useMemo(() =>
    new THREE.MeshPhysicalMaterial({
      color:              new THREE.Color(metalColor),
      metalness:          mProps.metalness,
      roughness:          mProps.roughness,
      clearcoat:          0.55,
      clearcoatRoughness: 0.06,
      envMapIntensity:    3.5,
      reflectivity:       1.0,
    }), [metalColor, mProps]);

  const settingMat = useMemo(() =>
    new THREE.MeshPhysicalMaterial({
      color:              new THREE.Color(metalColor),
      metalness:          mProps.metalness,
      roughness:          mProps.roughness + 0.05,
      clearcoat:          0.35,
      clearcoatRoughness: 0.10,
      envMapIntensity:    3.0,
    }), [metalColor, mProps]);

  // Physically-correct gem with transmission + real IOR
  const gemMat = useMemo(() => {
    if (config.gem === 'none') return null;
    const isDiamond = config.gem === 'diamond';
    return new THREE.MeshPhysicalMaterial({
      color:              new THREE.Color(gemColor),
      metalness:          0.0,
      roughness:          0.0,
      transmission:       isDiamond ? 0.97 : 0.88,
      thickness:          2.0,
      ior:                isDiamond ? 2.42 : 1.76,
      clearcoat:          1.0,
      clearcoatRoughness: 0.0,
      transparent:        true,
      opacity:            0.94,
      envMapIntensity:    5.0,
      emissive:           new THREE.Color(gemColor).multiplyScalar(0.05),
    });
  }, [gemColor, config.gem]);

  // Gentle auto-rotation (y-axis)
  useFrame((_s, dt) => {
    if (groupRef.current) groupRef.current.rotation.y += dt * 0.20;
  });

  const bw     = config.bandWidth ?? 0.14;
  const gs     = config.gemSize   ?? 1.0;
  const hasGem = config.gem !== 'none' && gemMat !== null;
  const shape  = config.gemShape ?? 'round';

  // ── BAND ─────────────────────────────────────────────────────────────────
  // *** NO rotation on the torus ***
  // Default TorusGeometry lies in the XY plane — looks like a ring standing upright
  // when the camera is at (0, 0.5, 5.5). Stone at Y=+1 is the top of the ring. ✓
  const Band = ({ w = 1 }: { w?: number }) => (
    <mesh material={bandMat} castShadow receiveShadow>
      <torusGeometry args={[1, bw * w, 32, 256]} />
    </mesh>
  );

  // ── SOLITAIRE — 6-prong cathedral (matches rose gold solitaire ref) ───────
  const Solitaire = () => {
    const gemR    = gs * 0.28;
    const gemY    = 1.0 + bw + gemR * 0.18 + 0.22;  // sits on top of band + gallery
    const prongR  = gemR * 1.10;
    const crownY  = gemY + gemR * 0.146 + gemR * 0.017/2;

    return (
      <>
        <Band />

        {/* Gallery: 4 tapered cathedral columns */}
        {[0, Math.PI*0.5, Math.PI, Math.PI*1.5].map((a, i) => (
          <mesh key={i} material={settingMat} castShadow
            position={[Math.cos(a)*bw*0.72, 1.0 + bw + 0.10, Math.sin(a)*bw*0.72]}>
            <cylinderGeometry args={[bw*0.22, bw*0.38, 0.22, 8]} />
          </mesh>
        ))}

        {/* Seat plate at base of setting */}
        <mesh material={settingMat} castShadow
          position={[0, 1.0 + bw + 0.005, 0]}>
          <cylinderGeometry args={[prongR*0.82, prongR*0.88, 0.028, 36]} />
        </mesh>

        {/* Bezel collar at girdle level */}
        <mesh material={settingMat} castShadow
          position={[0, gemY, 0]} rotation={[Math.PI/2, 0, 0]}>
          <torusGeometry args={[gemR*1.02, bw*0.18, 10, 40]} />
        </mesh>

        {/* 6 prongs */}
        {Array.from({length:6}).map((_, i) => (
          <Prong key={i} mat={settingMat}
            a={(i/6)*Math.PI*2}
            r={prongR}
            y0={1.0 + bw + 0.12}
            y1={crownY + 0.025}
            thick={bw * 0.33} />
        ))}

        {/* Shoulder pavé accents */}
        {hasGem && <>
          <ShoulderAccents mat={gemMat!} side={1}  bw={bw} />
          <ShoulderAccents mat={gemMat!} side={-1} bw={bw} />
        </>}

        {/* Main stone */}
        {hasGem && (
          <Gem size={gemR} mat={gemMat!}
            px={0} py={gemY} pz={0}
            ry={Math.PI/4} shape={shape} />
        )}
      </>
    );
  };

  // ── HALO ──────────────────────────────────────────────────────────────────
  const Halo = () => {
    const gemR    = gs * 0.24;
    const gemY    = 1.0 + bw + gemR * 0.18 + 0.20;
    const haloR   = gemR * 1.60;
    const mini    = gemR * 0.115;
    const crownY  = gemY + gemR * 0.146;

    return (
      <>
        <Band />
        {/* Gallery stem */}
        <mesh material={settingMat} castShadow position={[0, 1.0+bw+0.10, 0]}>
          <cylinderGeometry args={[bw*0.55, bw*0.88, 0.20, 16]} />
        </mesh>
        {/* Halo base disc */}
        <mesh material={settingMat} castShadow position={[0, 1.0+bw+0.20, 0]}>
          <cylinderGeometry args={[haloR*1.12, haloR*1.12, 0.050, 48]} />
        </mesh>
        {/* Girdle bezel */}
        <mesh material={settingMat} castShadow
          position={[0, gemY, 0]} rotation={[Math.PI/2,0,0]}>
          <torusGeometry args={[gemR*1.02, bw*0.20, 10, 40]} />
        </mesh>
        {/* 4 prongs */}
        {Array.from({length:4}).map((_, i) => (
          <Prong key={i} mat={settingMat}
            a={(i/4)*Math.PI*2 + Math.PI/4}
            r={gemR*1.08} y0={1.0+bw+0.20}
            y1={crownY+0.015} thick={bw*0.28} />
        ))}
        {/* Center stone */}
        {hasGem && <Gem size={gemR} mat={gemMat!}
          px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape} />}
        {/* 16 halo melee diamonds */}
        {hasGem && Array.from({length:16}).map((_,i) => {
          const a=(i/16)*Math.PI*2;
          return <Gem key={i} size={mini} mat={gemMat!}
            px={Math.cos(a)*haloR} py={1.0+bw+0.22} pz={Math.sin(a)*haloR}
            shape="round" />;
        })}
        {/* Shoulder accents */}
        {hasGem && <>
          <ShoulderAccents mat={gemMat!} side={1}  bw={bw} />
          <ShoulderAccents mat={gemMat!} side={-1} bw={bw} />
        </>}
      </>
    );
  };

  // ── ETERNITY ──────────────────────────────────────────────────────────────
  const Eternity = () => (
    <>
      <Band w={1.3} />
      {hasGem && Array.from({length:18}).map((_,i) => {
        const a=(i/18)*Math.PI*2;
        const R=1.0+bw*0.30;
        return <Gem key={i} size={bw*0.50} mat={gemMat!}
          px={Math.cos(a)*R} py={Math.sin(a)*R} pz={0}
          ry={a+Math.PI/2} shape={shape} />;
      })}
    </>
  );

  // ── CLUSTER ───────────────────────────────────────────────────────────────
  const Cluster = () => {
    const gemY = 1.0 + bw + 0.18;
    return (
      <>
        <Band />
        <mesh material={settingMat} castShadow position={[0, 1.0+bw+0.04, 0]}>
          <cylinderGeometry args={[gs*0.50, gs*0.46, 0.08, 7]} />
        </mesh>
        {hasGem && <>
          <Gem size={gs*0.20} mat={gemMat!} px={0} py={gemY} pz={0}
            ry={Math.PI/4} shape={shape} />
          {Array.from({length:6}).map((_,i) => {
            const a=(i/6)*Math.PI*2;
            return <Gem key={`c${i}`} size={gs*0.10} mat={gemMat!}
              px={Math.cos(a)*gs*0.36} py={gemY-gs*0.06} pz={Math.sin(a)*gs*0.36} />;
          })}
          {Array.from({length:8}).map((_,i) => {
            const a=(i/8)*Math.PI*2+Math.PI/8;
            return <Gem key={`o${i}`} size={gs*0.065} mat={gemMat!}
              px={Math.cos(a)*gs*0.52} py={gemY-gs*0.10} pz={Math.sin(a)*gs*0.52} />;
          })}
        </>}
      </>
    );
  };

  // ── SPLIT SHANK ───────────────────────────────────────────────────────────
  const SplitShank = () => {
    const gemR = gs * 0.26;
    const gemY = 1.0 + bw + gemR * 0.18 + 0.28;
    const crownY = gemY + gemR * 0.146;
    return (
      <>
        {/* Two slightly offset band halves */}
        {[-1,1].map(s => (
          <mesh key={s} material={bandMat} castShadow receiveShadow
            rotation={[0, s * 0.12, 0]}>
            <torusGeometry args={[1, bw*0.80, 28, 180]} />
          </mesh>
        ))}
        {/* Junction node */}
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.04,0]}>
          <sphereGeometry args={[bw*1.10, 16, 16]} />
        </mesh>
        {/* Setting stem */}
        <mesh material={settingMat} castShadow position={[0,1.0+bw+0.22,0]}>
          <cylinderGeometry args={[bw*0.60, bw*0.95, 0.24, 14]} />
        </mesh>
        {/* 4 prongs */}
        {hasGem && Array.from({length:4}).map((_,i) => (
          <Prong key={i} mat={settingMat}
            a={(i/4)*Math.PI*2+Math.PI/4}
            r={gemR*1.08} y0={1.0+bw+0.30}
            y1={crownY+0.015} thick={bw*0.30} />
        ))}
        {hasGem && <Gem size={gemR} mat={gemMat!}
          px={0} py={gemY} pz={0} ry={Math.PI/4} shape={shape} />}
      </>
    );
  };

  // ── PAVÉ ──────────────────────────────────────────────────────────────────
  const Pave = () => (
    <>
      <Band w={1.5} />
      {hasGem && <>
        {[-1,1].map(row => Array.from({length:24}).map((_,i) => {
          const a=(i/24)*Math.PI*2;
          const R=1+bw*row*0.40;
          return <Gem key={`${row}_${i}`} size={bw*0.27} mat={gemMat!}
            px={Math.cos(a)*R} py={Math.sin(a)*R} pz={bw*row*0.52}
            ry={a+Math.PI/2} shape={shape} />;
        }))}
        <Gem size={gs*0.18} mat={gemMat!}
          px={0} py={1.0+bw*1.5+gs*0.18} pz={0}
          ry={Math.PI/4} shape={shape} />
      </>}
    </>
  );

  // ── Render — group tilted slightly forward so stone is visible ─────────────
  // rotation.x = -0.25 rad ≈ 14° tilt toward camera — shows stone + band together
  return (
    <group ref={groupRef} rotation={[-0.25, 0, 0]}>
      {config.style === 'solitaire' && <Solitaire />}
      {config.style === 'halo'      && <Halo />}
      {config.style === 'eternity'  && <Eternity />}
      {config.style === 'cluster'   && <Cluster />}
      {config.style === 'split'     && <SplitShank />}
      {config.style === 'pave'      && <Pave />}
    </group>
  );
}