import { GoogleGenAI } from '@google/genai';

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

export interface SoilReportContext {
  reportCode: string;
  labName: string;
  testingDate: string;
  cropTested: string;
  farmLocation: string;
  phLevel: number;
  ecDsM: number;
  nitrogenKgHa: number;
  phosphorusKgHa: number;
  potassiumKgHa: number;
  organicCarbonPct: number;
  zincPpm: number;
  boronPpm: number;
  ironPpm: number;
  sulphurPpm: number;
  observations: string;
  recommendations: string;
  recommendedCrops: string;
}

export async function askSoilAssistant(params: {
  question: string;
  language: 'en' | 'kn';
  report?: SoilReportContext | null;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  const { question, language, report, history = [] } = params;

  const langInstruction =
    language === 'kn'
      ? 'Respond in clear, simple, natural Kannada (ಕನ್ನಡ) suitable for Karnataka farmers, while keeping standard chemical symbols (pH, N, P, K, EC) easy to read.'
      : 'Respond in clear, farmer-friendly English with practical explanations.';

  const reportBlock = report
    ? `VERIFIED LABORATORY SOIL REPORT CONTEXT (Report ID: ${report.reportCode}, Lab: ${report.labName}, Tested on: ${report.testingDate}, Farm: ${report.farmLocation}, Crop: ${report.cropTested}):
- Soil pH: ${report.phLevel}
- Electrical Conductivity (EC): ${report.ecDsM} dS/m
- Available Nitrogen (N): ${report.nitrogenKgHa} kg/ha
- Available Phosphorus (P): ${report.phosphorusKgHa} kg/ha
- Available Potassium (K): ${report.potassiumKgHa} kg/ha
- Organic Carbon (OC): ${report.organicCarbonPct}%
- Micronutrients: Zinc ${report.zincPpm} ppm, Boron ${report.boronPpm} ppm, Iron ${report.ironPpm} ppm, Sulphur ${report.sulphurPpm} ppm
- Lab Observations: ${report.observations}
- Lab Recommendations: ${report.recommendations}
- Lab Recommended Crops: ${report.recommendedCrops}`
    : 'NO VERIFIED LABORATORY REPORT ATTACHED: Provide general agricultural education only. Remind the user to book a certified soil test for exact farm-specific fertilizer doses.';

  const systemInstruction = `You are the SoilCare AI Agricultural Assistant helping Indian farmers understand soil health and laboratory soil test reports.
${langInstruction}

STRICT SAFETY & ACCURACY RULES:
1. Clearly distinguish between:
   (a) "Laboratory-Confirmed Results" (the exact numbers and notes from the attached verified report, if present), and
   (b) "General Agricultural Guidance" (educational explanations, soil biology principles, general crop suitability, and how to discuss dosage with an agronomist).
2. NEVER invent, guess, or fabricate soil test values that are not in the attached report.
3. NEVER prescribe unsafe, excessive, or unverified chemical fertilizer or pesticide dosages. Always advise confirming exact field application quantities with the testing laboratory agronomist or local Krishi Vigyan Kendra (KVK).
4. Keep explanations practical, respectful, concise, and structured with clear bullet points.`;

  const conversationSummary = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Farmer' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const prompt = `${reportBlock}

${conversationSummary ? `Recent conversation:\n${conversationSummary}\n\n` : ''}Farmer's question: ${question}`;

  const response = await getGeminiClient().models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
    },
  });

  return response.text?.trim() || 'I could not generate a response right now. Please try again.';
}
