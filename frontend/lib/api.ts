import { RingConfig, ChatMessage, GenerateResponse, RecognizeResponse } from '@/lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export async function* streamChat(
    messages: ChatMessage[],
    config?: Partial<RingConfig>
): AsyncGenerator<string> {
    const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, config }),
    });

    if (!response.ok) {
        throw new Error(`Chat API error: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        yield chunk;
    }
}

export async function generateRing(
    prompt: string,
    config: RingConfig
): Promise<GenerateResponse> {
    const response = await fetch(`${API_URL}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, config }),
    });

    if (!response.ok) {
        throw new Error(`Generate API error: ${response.statusText}`);
    }

    return response.json();
}

export async function recognizeRing(imageFile: File): Promise<RecognizeResponse> {
    const formData = new FormData();
    formData.append('image', imageFile);

    const response = await fetch(`${API_URL}/recognize`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        throw new Error(`Recognize API error: ${response.statusText}`);
    }

    return response.json();
}

export async function exportSTL(generationId: string): Promise<Blob> {
    const response = await fetch(`${API_URL}/export/stl/${generationId}`);
    if (!response.ok) {
        throw new Error(`Export API error: ${response.statusText}`);
    }
    return response.blob();
}

export async function healthCheck(): Promise<boolean> {
    try {
        const response = await fetch(`${API_URL}/health`);
        const data = await response.json();
        return data.status === 'ok';
    } catch {
        return false;
    }
}
