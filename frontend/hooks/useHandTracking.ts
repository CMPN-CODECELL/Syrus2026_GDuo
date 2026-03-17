import { useEffect, useRef, useState, useCallback } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export const useHandTracking = () => {
    const [landmarks, setLandmarks] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const lastUpdateRef = useRef<number>(0);
    const lastLandmarksRef = useRef<any>(null);

    useEffect(() => {
        const init = async () => {
            try {
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
                );
                const handLandmarker = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 1
                });
                handLandmarkerRef.current = handLandmarker;
                setIsLoading(false);
            } catch (e) {
                console.error("HandLandmarker init error:", e);
                setIsLoading(false);
            }
        };
        init();
    }, []);

    const detectHands = useCallback((video: HTMLVideoElement) => {
        if (!handLandmarkerRef.current) return;
        const now = performance.now();
        if (now - lastUpdateRef.current < 50) return; // throttle updates ~20fps
        const startTimeMs = performance.now();
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);
        const next = results.landmarks && results.landmarks.length > 0 ? results.landmarks[0] : null;
        const prev = lastLandmarksRef.current;
        if (!prev && !next) return;
        if (prev && next) {
            const dx = Math.abs(prev[13]?.x - next[13]?.x);
            const dy = Math.abs(prev[13]?.y - next[13]?.y);
            if (dx < 0.001 && dy < 0.001) return;
        }
        lastUpdateRef.current = now;
        lastLandmarksRef.current = next;
        setLandmarks(next);
    }, []);

    return { landmarks, isLoading, detectHands };
};
