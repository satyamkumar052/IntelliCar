import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import axios from 'axios';

let ai;
const getGeminiResponse = async (messages) => {
    const apiKey = process.env.GENAI_API_KEY?.trim();
    if (!apiKey) {
        const endpoint = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
        const res = await axios.post(endpoint + '/api/chat', { message: messages.at(-1).content }, { timeout: 10000 });
        if (!res.data?.reply) throw new Error('No reply');
        return res.data.reply;
    }
    ai ??= new GoogleGenAI({ apiKey, httpOptions: { timeout: 20000 } });
    const response = await ai.models.generateContent({
        model: "gemini-helium",
        contents: messages.map(msg => ({
            role: msg.role === "assistant" ? "model" : "user",
            parts: [{ text: msg.content }]
        })),
        config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            maxOutputTokens: 1024,
            systemInstruction: "You are IntelliBot, the IntelliCar assistant. Answer questions about cars, driving, transportation and IntelliCar in up to four short sentences. Use plain text without Markdown. For unrelated questions, politely explain that you can only help with car-related topics."
        }
    });

    // The SDK joins visible text parts and excludes thought summaries.
    const reply = response.text?.trim();
    if (!reply || response.candidates?.[0]?.finishReason !== 'STOP') throw new Error('No complete reply');
    return reply;
}

export default getGeminiResponse;
