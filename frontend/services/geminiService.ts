import axios from 'axios';

interface GeminiAnalysis {
  skinUndertone: 'warm' | 'cool' | 'neutral';
  handShape: string;
  recommendations: string[];
}

export const analyzeUserProfile = async (imageBase64: string): Promise<GeminiAnalysis> => {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("Gemini API key not found. Using fallback analysis.");
    return {
      skinUndertone: 'neutral',
      handShape: 'Standard',
      recommendations: [
        "✨ Versatile choices look great on you!",
        "💍 Round or Oval cuts are classic and suit your hand shape.",
        "💎 Consider Platinum for a timeless investment."
      ]
    };
  }

  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        contents: [
          {
            parts: [
              {
                text: `Analyze this image of a hand or neck to provide high-end jewelry recommendations. 
                Identify:
                1. skinUndertone: "warm", "cool", or "neutral"
                2. handShape: describe briefly (e.g., "Long and Slender", "Wide and Strong")
                3. recommendations: an array of 3 specific ring/necklace styling tips based on their specific body characteristics.
                
                Respond ONLY with valid JSON.
                Format: {"skinUndertone": "...", "handShape": "...", "recommendations": ["...", "...", "..."]}`
              },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: imageBase64
                }
              }
            ]
          }
        ]
      }
    );

    const text = response.data.candidates[0].content.parts[0].text;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error("Invalid Gemini response format");
  } catch (error) {
    console.error("Gemini analysis error, using fallback:", error);
    return {
      skinUndertone: 'neutral',
      handShape: 'Standard',
      recommendations: [
        "✨ Analysis unavailable, but classic designs suit everyone!",
        "💍 Round or Oval cuts are perfect choices.",
        "💎 Consider high-quality materials for a lasting piece."
      ]
    };
  }
};
