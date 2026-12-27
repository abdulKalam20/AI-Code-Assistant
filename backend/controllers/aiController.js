const { GoogleGenAI } = require('@google/genai');
const CodeHistory = require("../models/CodeHistory");

exports.analyzeCode = async (req, res) => {
  try {
    const { code, language } = req.body;

    // We make sure the API Key is provided for Gemini
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Missing GEMINI_API_KEY. Please add it to your backend/.env file." });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemPrompt = `You are an expert senior software engineer.
Your task is to analyze the provided code, identify any errors, and provide a corrected version.

IMPORTANT: You must respond in STRICT JSON format matching this schema:
{
  "errors": "Detailed explanation of the errors found in the code. If no errors, state that.",
  "fixedCode": "The fully corrected code. Do NOT use markdown code blocks inside this string.",
  "suggestions": "Suggestions for improving the code.",
  "isFixed": boolean
}`;

    const userPrompt = `Language: ${language}\n\nCode to analyze:\n${code}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      }
    });

    const aiText = response.text;

    console.log("AI RAW RESPONSE:\n", aiText); // 🔥 DEBUG

    let parsed;

    try {
      parsed = JSON.parse(aiText.trim());
    } catch (err) {
      console.log("PARSE ERROR:", err.message);

      parsed = {
        errors: "Failed to parse AI response",
        fixedCode: aiText,
        suggestions: "AI returned unexpected format"
      };
    }

    // 🔥 Save to MongoDB (Optional, ignore if fails)
    let saved = parsed;
    try {
      const dbRecord = await CodeHistory.create({
        code,
        language,
        errorMessages: parsed.errors, // Ensure it's a string
        fixedCode: parsed.fixedCode,
        suggestions: parsed.suggestions
      });
      saved = dbRecord;
    } catch (dbError) {
      console.log("MongoDB Save Error:", dbError.message);
      // Fallback: send the raw parsed data to frontend so the UI still works
      saved = {
        code,
        language,
        errorMessages: typeof parsed.errors === 'string' ? parsed.errors : JSON.stringify(parsed.errors),
        fixedCode: parsed.fixedCode,
        suggestions: typeof parsed.suggestions === 'string' ? parsed.suggestions : JSON.stringify(parsed.suggestions)
      };
    }

    res.json(saved);

  } catch (error) {
    console.log("AI ERROR:", error.message);
    
    if (error.message.includes("429")) {
      return res.status(429).json({ error: "Rate limit exceeded! You've made too many requests in a short time. Please wait a minute and try again." });
    }
    
    if (error.message.includes("503")) {
      return res.status(503).json({ error: "The AI model is currently overloaded. Please wait a few seconds and try again." });
    }

    res.status(500).json({ error: "AI failed: " + error.message });
  }
};
exports.chat = async (req, res) => {
  try {
    const { messages, code, language } = req.body;
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const contents = messages.map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }],
    }));

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: `You are a helpful coding assistant. Reply in the same language the user writes in.
The user's current ${language} code is:
${code}

If the user asks to change, fix, convert or improve the code, put the full new code in "updatedCode".
If they only ask a question, set "updatedCode" to an empty string.
Respond in STRICT JSON: {"reply": "short explanation", "updatedCode": "full code or empty string"}
Do NOT use markdown code blocks inside updatedCode.`,
        responseMimeType: "application/json",
      },
    });

    const data = JSON.parse(response.text.trim());
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Chat failed: " + error.message });
  }
};