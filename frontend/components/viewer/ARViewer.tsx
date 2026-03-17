'use client';

import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, Environment } from '@react-three/drei';

interface ARViewerProps {
    landmarks: any; // HandLandmarks or PoseLandmarks
    glbUrl: string | null;
    material: string;
}

const RingModel = ({ url, landmarks, material }: { url: string; landmarks: any; material: string }) => {
    const { scene } = useGLTF(url);
    const modelRef = useRef<THREE.Group>(null);

    // Memoize material colors
    const colors = useMemo(() => ({
        'gold': '#FFD700',
        'silver': '#C0C0C0',
        'platinum': '#E5E4E2',
        'rose-gold': '#B76E79',
        'blackened': '#333333'
    }), []);

    useFrame(() => {
        if (!modelRef.current || !landmarks) return;

        // Better tracking logic for rings
        // We use Middle Finger Proximal (13) as the base and MCP (9) for direction
        const base = landmarks[13];
        const tip = landmarks[14]; // Middle finger intermediate

        if (!base || !tip) return;


        // Rotation: Point towards the next landmark
        const direction = new THREE.Vector3(
            -(tip.x - base.x),
            -(tip.y - base.y),
            -(tip.z - base.z)
        ).normalize();
        
        const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            direction
        );
        modelRef.current.quaternion.slerp(quaternion, 0.2);

        // Scale: Distance between landmarks
        const dist = Math.sqrt(
            Math.pow(tip.x - base.x, 2) + 
            Math.pow(tip.y - base.y, 2)
        );
        modelRef.current.scale.setScalar(dist * 15);
    });

    useMemo(() => {
        if (!scene) return;
        scene.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
                const mesh = child as THREE.Mesh;
                const mat = new THREE.MeshStandardMaterial({
                    color: colors[material as keyof typeof colors] || colors.gold,
                    metalness: 1.0,
                    roughness: 0.1,
                    envMapIntensity: 1.5
                });
                mesh.material = mat;
            }
        });
    }, [scene, material, colors]);

    return <primitive ref={modelRef} object={scene} />;
};

export const ARViewer: React.FC<ARViewerProps> = ({ landmarks, glbUrl, material }) => {
    return (
        <div className="w-full h-full">
            {!glbUrl ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 text-white/30 text-[10px] font-bold uppercase tracking-widest">
                    Waiting for 3D Model...
                </div>
            ) : (
                <Canvas 
                    camera={{ position: [0, 0, 5], fov: 45 }}
                    gl={{ alpha: true, antialias: true }}
                >
                    <ambientLight intensity={0.7} />
                    <pointLight position={[10, 10, 10]} intensity={1.5} />
                    <RingModel url={glbUrl} landmarks={landmarks} material={material} />
                    <Environment preset="studio" />
                </Canvas>
            )}
        </div>
    );
};
