import { GoogleGenAI, Type } from "@google/genai";

export const generateAutomationTemplates = async (postTopic: string) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
    I am creating an automation for a LinkedIn post about "${postTopic}".
    
    1. I need 3 distinct, professional, yet conversational comment reply variations thanking the user or engaging with them.
    2. I also need 3 distinct direct message (DM) template variations to send to them after replying.
    
    IMPORTANT: Use the placeholder "{firstName}" where you would naturally use the person's first name.
    
    Return the response in JSON format with the following structure:
    {
      "replies": ["reply 1", "reply 2", "reply 3"],
      "dms": ["dm 1", "dm 2", "dm 3"]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replies: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            dms: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    return JSON.parse(text) as { replies: string[], dms: string[] };
  } catch (error) {
    console.error("Error generating templates:", error);
    // Fallback if API fails or key is missing
    return {
      replies: [
        "Thanks for commenting, {firstName}! Glad you found this useful.",
        "Great point, {firstName}! I appreciate your insights.",
        "Thanks for the support! Let's keep the conversation going."
      ],
      dms: [
        "Hi {firstName}, thanks for commenting on my recent post. I'd love to connect!",
        "Hello {firstName}, I saw your comment and wanted to reach out directly.",
        "Hey {firstName}, really appreciated your thoughts on my post today."
      ]
    };
  }
};