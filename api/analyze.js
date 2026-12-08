
import { GoogleGenAI } from "@google/genai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { profile, prompt } = req.body || {};

  if (!profile || typeof profile !== "object" || typeof prompt !== "string") {
    return res.status(400).json({
      error: "Please send your profile and an analysis prompt."
    });
  }

  if (prompt.trim().length < 10 || prompt.length > 3000) {
    return res.status(400).json({
      error: "Please enter a prompt between 10 and 3000 characters."
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(503).json({
      error: "Gemini API key is not configured on the server."
    });
  }

  const safeProfile = {
    age: String(profile.age ?? "").slice(0, 30),
    currentSituation: String(profile.currentSituation ?? "").slice(0, 500),
    monthlyIncome: String(profile.monthlyIncome ?? "").slice(0, 30),
    monthlyExpenses: String(profile.monthlyExpenses ?? "").slice(0, 30),
    studyHours: String(profile.studyHours ?? "").slice(0, 30),
    skills: String(profile.skills ?? "").slice(0, 300),
    habits: String(profile.habits ?? "").slice(0, 500),
    goal: String(profile.goal ?? "").slice(0, 500),
    timeHorizon: String(profile.timeHorizon ?? "3 years").slice(0, 30)
  };

  const systemInstruction = `
You are FutureLife AI, a careful personal planning assistant.
Analyze only user-provided information.
Do not claim to know the future or guarantee outcomes.
Use simple, supportive English and practical advice.
Separate facts from assumptions.

Use these exact headings:
## Snapshot
## Possible future scenarios
## Strengths to build on
## Risks and blind spots
## Recommended action plan
## What to track

Include best-case, likely-case and difficult-case scenarios.
Keep the answer under about 900 words.
`;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model,
      contents: `PERSONAL DATA:\n${JSON.stringify(safeProfile, null, 2)}\n\nUSER'S ANALYSIS PROMPT:\n${prompt.trim()}`,
      config: {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 8192,
        ...(/flash/i.test(model)
          ? { thinkingConfig: { thinkingBudget: 0 } }
          : {})
      }
    });

    const report = response.text?.trim();

    if (!report) {
      return res.status(502).json({
        error: "Gemini returned an empty answer. Please try again."
      });
    }

    return res.status(200).json({ report, model });

  } catch (error) {
    console.error("Gemini error:", error);

    return res.status(500).json({
      error: "AI request failed. Check your Gemini API key, model and usage limits."
    });
  }
}
