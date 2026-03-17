import { useEffect, useRef, useState } from 'react';
import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export const usePoseTracking = () => {
    const [landmarks, setLandmarks] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);

    useEffect(() => {
        const init = async () => {
            try {
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
                );
                const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO"
                });
                poseLandmarkerRef.current = poseLandmarker;
                setIsLoading(false);
            } catch (e) {
                console.error("PoseLandmarker init error:", e);
                setIsLoading(false);
            }
        };
        init();
    }, []);

    const detectPose = (video: HTMLVideoElement) => {
        if (!poseLandmarkerRef.current) return;
        const startTimeMs = performance.now();
        const results = poseLandmarkerRef.current.detectForVideo(video, startTimeMs);
        if (results.landmarks && results.landmarks.length > 0) {
            setLandmarks(results.landmarks[0]);
        } else {
            setLandmarks(null);
        }
    };

    return { landmarks, isLoading, detectPose };
};
