import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export const useHandTracking = () => {
    const [landmarks, setLandmarks] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);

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

    const detectHands = (video: HTMLVideoElement) => {
        if (!handLandmarkerRef.current) return;
        const startTimeMs = performance.now();
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);
        if (results.landmarks && results.landmarks.length > 0) {
            setLandmarks(results.landmarks[0]);
        } else {
            setLandmarks(null);
        }
    };

    return { landmarks, isLoading, detectHands };
};
