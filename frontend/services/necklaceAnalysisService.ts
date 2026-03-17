// services/necklaceAnalysisService.ts
// Calls GPT-4o Vision to extract structured necklace data from an image

import { NecklaceAnalysis } from '@/store/necklaceStore';

export async function analyzeNecklaceImage(base64Image: string): Promise<NecklaceAnalysis> {
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OpenAI API key not set');

  const prompt = `Analyze this jewelry image carefully. It should be a necklace.
Return ONLY a valid JSON object with exactly these keys, no explanation, no markdown:
{
  "chainType": "cable" | "rope" | "box" | "figaro" | "snake",
  "metal": "gold" | "white-gold" | "rose-gold" | "silver" | "platinum",
  "pendantGemstone": "diamond" | "ruby" | "sapphire" | "emerald" | "amethyst" | "topaz" | "pearl" | "none",
  "chainLength": "choker" | "princess" | "matinee" | "opera",
  "pendantSize": "small" | "medium" | "large",
  "hasPendant": true | false,
  "description": "one sentence describing the necklace"
}
Pick the closest matching value for each field. JSON only.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      max_tokens: 300,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: `data:image/jpeg;base64,${base64Image}` },
            },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI error: ${err}`);
  }

  const data = await response.json();
  const raw = data.choices[0].message.content
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();

  return JSON.parse(raw) as NecklaceAnalysis;
}