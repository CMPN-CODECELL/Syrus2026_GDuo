'use client';

import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, Environment } from '@react-three/drei';
import { RingModel } from './RingModel';
import { RingConfig } from '@/lib/types';

interface ARViewerProps {
    landmarks: any; // HandLandmarks or PoseLandmarks
    glbUrl: string | null;
    material: string;
    config?: RingConfig;
}

const TrackedGroup = ({ landmarks, children, occlude = true }: { landmarks: any; children: React.ReactNode; occlude?: boolean }) => {
    const groupRef = useRef<THREE.Group>(null);
    const occluderRef = useRef<THREE.Mesh>(null);
    const lastPos = useRef(new THREE.Vector3(0, 0, 0));
    const lastQuat = useRef(new THREE.Quaternion());
    const lastScale = useRef(0.12);
    const { camera } = useThree();
    const tmpV1 = useRef(new THREE.Vector3());
    const tmpV2 = useRef(new THREE.Vector3());
    const tmpV3 = useRef(new THREE.Vector3());
    const occluderMat = useMemo(() => new THREE.MeshBasicMaterial({
        color: 0xffffff,
        depthWrite: true,
        depthTest: true,
        colorWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    }), []);

    useFrame(() => {
        if (!groupRef.current || !landmarks) return;

        // Ring finger landmarks: MCP=13, PIP=14, DIP=15, TIP=16
        const mcp = landmarks[13];
        const pip = landmarks[14];
        const dip = landmarks[15];
        const tip = landmarks[16];
        const wrist = landmarks[0];
        const indexMcp = landmarks[5];
        const pinkyMcp = landmarks[17];
        if (!mcp || !pip || !dip || !tip) return;

        const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
        const px = lerp(mcp.x, pip.x, 0.18);
        const py = lerp(mcp.y, pip.y, 0.18);
        const pz = lerp(mcp.z || 0, pip.z || 0, 0.18);

        const zPlane = THREE.MathUtils.clamp(-pz * 2.0, -1.0, 1.0);
        const toWorld = (pt: any) => {
            const nx = (1 - pt.x) * 2 - 1;
            const ny = 1 - pt.y * 2;
            const vec = new THREE.Vector3(nx, ny, 0.5).unproject(camera);
            const dir = vec.sub(camera.position).normalize();
            const t = (zPlane - camera.position.z) / dir.z;
            return camera.position.clone().add(dir.multiplyScalar(t));
        };

        const mcpW = toWorld(mcp);
        const pipW = toWorld(pip);
        const dipW = toWorld(dip);
        const tipW = toWorld(tip);
        const targetPos = mcpW.clone().lerp(pipW, 0.18);
        const camDir = camera.position.clone().sub(targetPos).normalize();

        // Palm normal to stabilize roll and help occlusion feel "wrapped"
        let palmNormal = new THREE.Vector3(0, 1, 0);
        if (wrist && indexMcp && pinkyMcp) {
            const wW = toWorld(wrist);
            const iW = toWorld(indexMcp);
            const pW = toWorld(pinkyMcp);
            const v1 = tmpV1.current.copy(iW).sub(wW);
            const v2 = tmpV2.current.copy(pW).sub(wW);
            palmNormal = tmpV3.current.copy(v1).cross(v2).normalize();
            if (palmNormal.lengthSq() < 1e-5) {
                palmNormal.set(0, 1, 0);
            }
        }
        if (palmNormal.dot(camDir) < 0) palmNormal.negate();

        // Sink slightly into finger to improve superimposition
        const sink = mcpW.distanceTo(pipW) * 0.06;
        targetPos.add(palmNormal.clone().multiplyScalar(-sink));
        lastPos.current.lerp(targetPos, 0.3);
        groupRef.current.position.copy(lastPos.current);

        const fingerDir = tipW.clone().sub(mcpW).normalize();
        // Build orientation: ring axis aligns with finger direction, roll follows palm normal
        const blendedUp = palmNormal.clone().multiplyScalar(0.65).add(camDir.clone().multiplyScalar(0.35)).normalize();
        let yAxis = blendedUp.clone().sub(fingerDir.clone().multiplyScalar(blendedUp.dot(fingerDir)));
        if (yAxis.lengthSq() < 1e-5) {
            yAxis = new THREE.Vector3(0, 1, 0).sub(fingerDir.clone().multiplyScalar(fingerDir.y));
        }
        yAxis.normalize();
        const xAxis = new THREE.Vector3().crossVectors(yAxis, fingerDir).normalize();
        const yAxisOrtho = new THREE.Vector3().crossVectors(fingerDir, xAxis).normalize();
        const mat = new THREE.Matrix4().makeBasis(xAxis, yAxisOrtho, fingerDir);
        const quat = new THREE.Quaternion().setFromRotationMatrix(mat);
        lastQuat.current.slerp(quat, 0.3);
        groupRef.current.quaternion.copy(lastQuat.current);

        const segLen = mcpW.distanceTo(pipW);
        const midLen = pipW.distanceTo(dipW);
        const refLen = segLen * 0.7 + midLen * 0.3;
        const targetRadius = refLen * 0.26;
        const baseRadius = 1.0; // RingModel torus radius
        const scale = Math.min(Math.max(targetRadius / baseRadius, 0.035), 0.22);
        lastScale.current = lastScale.current * 0.7 + scale * 0.3;
        groupRef.current.scale.setScalar(lastScale.current);

        if (occluderRef.current) {
            occluderRef.current.scale.setScalar(0.98);
        }
    });

    return (
        <group ref={groupRef}>
            {occlude ? (
                <mesh
                    ref={occluderRef}
                    renderOrder={-1}
                    frustumCulled={false}
                    material={occluderMat}
                    rotation={[Math.PI / 2, 0, 0]}
                >
                    <cylinderGeometry args={[0.84, 0.84, 0.9, 24, 1, false]} />
                </mesh>
            ) : null}
            {children}
        </group>
    );
};

const GLBRingModel = ({ url, landmarks, material }: { url: string; landmarks: any; material: string }) => {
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

    return (
        <TrackedGroup landmarks={landmarks}>
            <primitive ref={modelRef} object={scene} />
        </TrackedGroup>
    );
};

export const ARViewer: React.FC<ARViewerProps> = ({ landmarks, glbUrl, material, config }) => {
    return (
        <div className="w-full h-full">
            {!glbUrl ? (
                <Canvas 
                    camera={{ position: [0, 0, 5], fov: 45 }}
                    gl={{ alpha: true, antialias: true }}
                >
                    <ambientLight intensity={0.7} />
                    <pointLight position={[10, 10, 10]} intensity={1.5} />
                    {config ? (
                        <TrackedGroup landmarks={landmarks}>
                            <RingModel config={config} spin={false} arMode gemBoost={1.22} />
                        </TrackedGroup>
                    ) : null}
                    <Environment preset="studio" />
                </Canvas>
            ) : (
                <Canvas 
                    camera={{ position: [0, 0, 5], fov: 45 }}
                    gl={{ alpha: true, antialias: true }}
                >
                    <ambientLight intensity={0.7} />
                    <pointLight position={[10, 10, 10]} intensity={1.5} />
                    <GLBRingModel url={glbUrl} landmarks={landmarks} material={material} />
                    <Environment preset="studio" />
                </Canvas>
            )}
        </div>
    );
};
