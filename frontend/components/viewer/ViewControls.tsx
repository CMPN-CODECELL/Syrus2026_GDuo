'use client';

import { useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type ViewMode = 'free' | 'front' | 'top' | 'side' | 'bottom';

// Camera presets — all look at the ring with stone visible
// Ring is in XY plane, stone at approximately Y=1.2
const VIEW_PRESETS: Record<ViewMode, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  free:   { pos: new THREE.Vector3(0,  0.8,  5.5), target: new THREE.Vector3(0, 0.4, 0) },
  front:  { pos: new THREE.Vector3(0,  0.5,  5.8), target: new THREE.Vector3(0, 0.5, 0) },
  top:    { pos: new THREE.Vector3(0,  6.5,  0.1), target: new THREE.Vector3(0, 0.0, 0) },
  side:   { pos: new THREE.Vector3(5.8,0.5,  0.0), target: new THREE.Vector3(0, 0.5, 0) },
  bottom: { pos: new THREE.Vector3(0, -5.5,  0.1), target: new THREE.Vector3(0, 0.0, 0) },
};

interface ViewControlsProps { viewMode: ViewMode; }

export function ViewControls({ viewMode }: ViewControlsProps) {
  const { camera } = useThree();
  const preset     = VIEW_PRESETS[viewMode];
  const targetPos  = useRef(preset.pos.clone());
  const targetLook = useRef(preset.target.clone());
  const autoAngle  = useRef(0);
  const isAuto     = useRef(viewMode === 'free');

  useEffect(() => {
    targetPos.current  = VIEW_PRESETS[viewMode].pos.clone();
    targetLook.current = VIEW_PRESETS[viewMode].target.clone();
    isAuto.current     = viewMode === 'free';
  }, [viewMode]);

  useFrame((_s, delta) => {
    if (isAuto.current) {
      autoAngle.current += delta * 0.38;
      targetPos.current.set(
        Math.sin(autoAngle.current) * 5.5,
        0.8,
        Math.cos(autoAngle.current) * 5.5,
      );
    }
    camera.position.lerp(targetPos.current, 0.07);
    // Smooth lookAt
    const curLook = new THREE.Vector3();
    camera.getWorldDirection(curLook);
    const desiredDir = targetLook.current.clone().sub(camera.position).normalize();
    const blended = curLook.lerp(desiredDir, 0.07).normalize();
    camera.lookAt(camera.position.clone().add(blended));
  });

  return null;
}