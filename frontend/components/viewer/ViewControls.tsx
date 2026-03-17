'use client';

import { useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type ViewMode = 'free' | 'front' | 'top' | 'side' | 'bottom';

/**
 * Camera presets — all aimed at Y=1.0 (the gem zone, not ring center).
 * Ring band is at Y=0 (torus center), stone is at Y≈1.2–1.5.
 * Aiming at Y=1.0 keeps BOTH band and stone in frame.
 */
const PRESETS: Record<ViewMode, { pos: [number,number,number]; target:[number,number,number] }> = {
  free:   { pos:[0,  3.5,  4.8], target:[0, 1.0, 0] },
  front:  { pos:[0,  1.2,  5.5], target:[0, 1.0, 0] },
  top:    { pos:[0,  7.0,  0.1], target:[0, 0.0, 0] },
  side:   { pos:[5.5,1.5,  0.0], target:[0, 1.0, 0] },
  bottom: { pos:[0, -5.0,  0.1], target:[0, 0.0, 0] },
};

interface ViewControlsProps { viewMode: ViewMode; }

export function ViewControls({ viewMode }: ViewControlsProps) {
  const { camera } = useThree();

  const targetPos  = useRef(new THREE.Vector3(...PRESETS[viewMode].pos));
  const lookTarget = useRef(new THREE.Vector3(...PRESETS[viewMode].target));
  const autoAngle  = useRef(0);
  const isAuto     = useRef(viewMode === 'free');

  useEffect(() => {
    const p = PRESETS[viewMode];
    targetPos.current.set(...p.pos);
    lookTarget.current.set(...p.target);
    isAuto.current = viewMode === 'free';
    // Instantly snap for non-free modes
    if(viewMode !== 'free') {
      camera.position.set(...p.pos);
      camera.lookAt(...p.target);
    }
  }, [viewMode, camera]);

  useFrame((_s, delta) => {
    if(isAuto.current) {
      autoAngle.current += delta * 0.35;
      // Orbit at radius 4.8, height 3.5 — classic jewellery 3/4 angle
      targetPos.current.set(
        Math.sin(autoAngle.current) * 4.8,
        3.5,
        Math.cos(autoAngle.current) * 4.8,
      );
    }

    // Smooth lerp toward target position
    camera.position.lerp(targetPos.current, 0.06);

    // Direct lookAt — no direction blending (that was the bug)
    camera.lookAt(lookTarget.current);
  });

  return null;
}