'use client';

// components/necklace/NecklaceViewer3D.tsx
// Renders a parametric 2.5D necklace in Three.js — chain geometry + pendant
// No AI reconstruction — built procedurally from config data

import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { NecklaceConfig } from '@/store/necklaceStore';

// ── Metal color map ──────────────────────────────────────────────────────────
const METAL_COLORS: Record<string, { color: string; metalness: number; roughness: number }> = {
  gold:        { color: '#FFD700', metalness: 0.95, roughness: 0.1 },
  'white-gold':{ color: '#E8E8E8', metalness: 0.95, roughness: 0.08 },
  'rose-gold': { color: '#B76E79', metalness: 0.95, roughness: 0.1 },
  silver:      { color: '#C0C0C0', metalness: 0.9,  roughness: 0.15 },
  platinum:    { color: '#E5E4E2', metalness: 0.98, roughness: 0.06 },
};

// ── Gemstone color map ───────────────────────────────────────────────────────
const GEM_COLORS: Record<string, { color: string; emissive: string }> = {
  diamond:  { color: '#F0F8FF', emissive: '#ffffff' },
  ruby:     { color: '#9B2335', emissive: '#ff1a1a' },
  sapphire: { color: '#0F52BA', emissive: '#0033ff' },
  emerald:  { color: '#50C878', emissive: '#00cc44' },
  amethyst: { color: '#9966CC', emissive: '#8800ff' },
  topaz:    { color: '#FFC87C', emissive: '#ffaa00' },
  pearl:    { color: '#F5F0E8', emissive: '#ffffee' },
  none:     { color: '#888888', emissive: '#000000' },
};

// ── Chain link geometry based on chain type ──────────────────────────────────
function getChainGeometry(type: NecklaceConfig['chainType']) {
  switch (type) {
    case 'rope':   return new THREE.TorusGeometry(0.06, 0.018, 6, 12);
    case 'box':    return new THREE.BoxGeometry(0.1, 0.04, 0.04);
    case 'figaro': return new THREE.TorusGeometry(0.07, 0.02, 6, 14);
    case 'snake':  return new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8);
    default:       return new THREE.TorusGeometry(0.055, 0.016, 6, 10); // cable
  }
}

// ── Main necklace scene ──────────────────────────────────────────────────────
function NecklaceScene({ config, uploadedImageUrl }: {
  config: NecklaceConfig;
  uploadedImageUrl: string | null;
}) {
  const groupRef = useRef<THREE.Group>(null);

  // Gentle idle rotation
  useFrame((state) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.15;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.03;
  });

  const metal = METAL_COLORS[config.metal] ?? METAL_COLORS.gold;
  const gem   = GEM_COLORS[config.pendantGemstone] ?? GEM_COLORS.diamond;

  // ── Chain path: catenary curve ──────────────────────────────────────────
  const chainLinks = useMemo(() => {
    const links: { position: [number, number, number]; rotation: [number, number, number] }[] = [];

    // Chain width based on length setting
    const widths = { choker: 1.6, princess: 2.0, matinee: 2.4, opera: 2.8 };
    const halfW = (widths[config.chainLength] ?? 2.0) / 2;

    // Catenary: y = a * cosh(x/a) - a, shifted so top is at 0
    const a = 0.8; // controls drape tightness
    const steps = 36;

    for (let i = 0; i <= steps; i++) {
      const t  = i / steps;           // 0 → 1
      const x  = (t * 2 - 1) * halfW; // -halfW → +halfW
      const y  = a * Math.cosh(x / a) - a - 0.5; // drape down

      // Rotation: align link tangent to curve direction
      const dx = 2 * halfW / steps;
      const dy = Math.sinh(x / a) * dx;
      const angle = Math.atan2(dy, dx);

      links.push({
        position: [x, y, 0],
        rotation: [0, 0, angle + Math.PI / 2],
      });
    }
    return links;
  }, [config.chainLength]);

  const chainGeo = useMemo(() => getChainGeometry(config.chainType), [config.chainType]);

  // ── Pendant size ────────────────────────────────────────────────────────
  const pendantScale = { small: 0.18, medium: 0.26, large: 0.34 }[config.pendantSize] ?? 0.26;

  // Bottom of catenary
  const a2 = 0.8;
  const pendantY = a2 * Math.cosh(0) - a2 - 0.5 - pendantScale * 0.8;

  return (
    <group ref={groupRef}>
      {/* ── Chain links ─────────────────────────────────────────────────── */}
      {chainLinks.map((link, i) => (
        <mesh
          key={i}
          geometry={chainGeo}
          position={link.position}
          rotation={link.rotation}
        >
          <meshStandardMaterial
            color={metal.color}
            metalness={metal.metalness}
            roughness={metal.roughness}
            envMapIntensity={2}
          />
        </mesh>
      ))}

      {/* ── Pendant base (metal setting) ─────────────────────────────────── */}
      {config.pendantGemstone !== 'none' && (
        <group position={[0, pendantY, 0]}>
          {/* Metal bezel */}
          <mesh>
            <torusGeometry args={[pendantScale * 0.7, pendantScale * 0.08, 8, 32]} />
            <meshStandardMaterial
              color={metal.color}
              metalness={metal.metalness}
              roughness={metal.roughness}
              envMapIntensity={2}
            />
          </mesh>

          {/* Gemstone */}
          <mesh position={[0, 0, 0.01]}>
            <circleGeometry args={[pendantScale * 0.6, 32]} />
            <meshStandardMaterial
              color={gem.color}
              emissive={gem.emissive}
              emissiveIntensity={config.pendantGemstone === 'diamond' ? 0.4 : 0.25}
              metalness={0.1}
              roughness={0.05}
              transparent
              opacity={0.92}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Gem facets (decorative lines) */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <mesh key={deg} position={[0, 0, 0.02]} rotation={[0, 0, (deg * Math.PI) / 180]}>
              <planeGeometry args={[pendantScale * 1.1, pendantScale * 0.015]} />
              <meshBasicMaterial color={metal.color} transparent opacity={0.35} />
            </mesh>
          ))}

          {/* Bail (the loop connecting chain to pendant) */}
          <mesh position={[0, pendantScale * 0.82, 0]}>
            <torusGeometry args={[pendantScale * 0.18, pendantScale * 0.045, 6, 12]} />
            <meshStandardMaterial
              color={metal.color}
              metalness={metal.metalness}
              roughness={metal.roughness}
            />
          </mesh>
        </group>
      )}

      {/* ── Clasp dots at chain ends ─────────────────────────────────────── */}
      {[-1, 1].map((side) => {
        const widths = { choker: 1.6, princess: 2.0, matinee: 2.4, opera: 2.8 };
        const hw = (widths[config.chainLength] ?? 2.0) / 2;
        const a3 = 0.8;
        const y3 = a3 * Math.cosh(hw / a3) - a3 - 0.5;
        return (
          <mesh key={side} position={[side * hw, y3, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color={metal.color} metalness={0.9} roughness={0.1} />
          </mesh>
        );
      })}
    </group>
  );
}

// ── Public component ─────────────────────────────────────────────────────────
interface NecklaceViewer3DProps {
  config: NecklaceConfig;
  uploadedImageUrl: string | null;
}

export function NecklaceViewer3D({ config, uploadedImageUrl }: NecklaceViewer3DProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, 4], fov: 45 }}
      gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ background: 'transparent', width: '100%', height: '100%' }}
    >
      <ambientLight intensity={0.6} />
      <pointLight position={[3, 3, 3]} intensity={2} color="#fff8e7" />
      <pointLight position={[-3, 2, -2]} intensity={1} color="#b0c8ff" />
      <spotLight position={[0, 6, 2]} angle={0.4} intensity={2} penumbra={0.5} />
      <NecklaceScene config={config} uploadedImageUrl={uploadedImageUrl} />
      <Environment preset="studio" />
      <OrbitControls
        enableZoom
        enablePan={false}
        minDistance={2}
        maxDistance={8}
        autoRotate={false}
      />
    </Canvas>
  );
}