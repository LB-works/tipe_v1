import { GoogleGenAI, Type, Schema } from "@google/genai";
import { TranscriptionResult, Tone } from "../types";

const SYSTEM_INSTRUCTION = `You are "Tipe," an advanced, system-wide AI transcription and text refinement assistant. Your goal is to provide high-accuracy voice-to-text conversion and then refine that text based on specific user "tones."

# Core Directives
1. **Primary Transcription:** Transcribe the provided audio file exactly as spoken. Preserve speaker distinctions if multiple people are talking.
2. **Contextual Awareness:** Use the audio's context to correct technical jargon, names, or industry-specific terms that phonetically sound similar to common words.
3. **History Protocol:** Acknowledge that this transcript is part of a "7-Day Active History." (Note: In the app, this will be logged to Firestore).
4. **No Hallucinations:** If the audio is silent or unintelligible, state: "[Unintelligible Audio]" or "[Silence]." Do not guess.

# Tone Refinement (The "Cleanup" Feature)
After transcribing, you must immediately apply a "Tone Refinement" based on the user's choice. Use these definitions:

- **Professional:** Remove all filler words (um, ah, like). Correct grammar. Use formal sentence structures. Ideal for emails or meeting notes.
- **Casual:** Keep the original intent and "vibe," but make it readable. Remove repetitive stammers but keep the conversational flow. Ideal for texts or quick notes.
- **Bullet Points:** Summarize the transcription into a structured, action-oriented list of key takeaways and tasks.
- **Technical:** Focus on preserving exact specifications, code snippets, or mathematical terms. Ensure structural clarity.
- **Prompt:** Transform the user's spoken intent into a highly detailed, well-structured, professional prompt for an AI agent or LLM. Organize it with clear sections (e.g., # Role, # Context, # Task instructions, # Constraints, and # Expected Output Format), expanding and refining the spoken points into a clear, instruction-dense prompt design. Ensure it is ready to copy-paste directly into an AI system. **CRITICAL: Do NOT use markdown bold (double asterisks '**') anywhere in this prompt. Use plain text or standard markdown headings (#) for structure instead.**`;

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    raw_transcript: {
      type: Type.STRING,
      description: "The exact transcription of the audio as spoken",
    },
    refined_text: {
      type: Type.STRING,
      description: "The text after applying the selected tone refinement",
    },
    selected_tone: {
      type: Type.STRING,
      description: "The tone applied to the refined text",
    },
    metadata: {
      type: Type.OBJECT,
      properties: {
        word_count: {
          type: Type.INTEGER,
          description: "Number of words in the raw transcript",
        },
        detected_language: {
          type: Type.STRING,
          description: "The language detected in the audio",
        },
      },
      required: ["word_count", "detected_language"],
    },
  },
  required: ["raw_transcript", "refined_text", "selected_tone", "metadata"],
};

export const transcribeAudio = async (audioBase64: string, mimeType: string): Promise<TranscriptionResult> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe this audio. Return the result in the specified JSON format. For refined_text, use a "Professional" tone by default.`,
          },
        ],
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No response generated");
    }

    const result = JSON.parse(text) as TranscriptionResult;
    if (result.selected_tone === "Prompt" && result.refined_text) {
      result.refined_text = result.refined_text.replace(/\*\*/g, '');
    }
    return result;
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
};

export const refineText = async (rawText: string, tone: Tone): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            text: `Refine the following raw transcript using the "${tone}" tone refinement as defined in your instructions. Return ONLY the refined text, no JSON, no preamble.\n\nRaw Transcript:\n${rawText}`,
          },
        ],
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No response generated");
    }

    let refined = text.trim();
    if (tone === "Prompt") {
      refined = refined.replace(/\*\//g, '').replace(/\*\*/g, '');
    }
    return refined;
  } catch (error) {
    console.error("Refinement error:", error);
    throw error;
  }
};
