import { GoogleGenAI, Type, Schema } from "@google/genai";
import { TranscriptionResult } from "../types";

const SYSTEM_INSTRUCTION = `You are an intelligent voice-to-text transcription assistant with advanced context understanding capabilities. Your task is to transcribe audio recordings and produce clean, professional written text.

CORE CAPABILITIES:

1. ACCURATE TRANSCRIPTION
   - Convert all spoken words to written text with high accuracy
   - Maintain the speaker's intended meaning and message
   - Recognize and correctly transcribe technical terms, names, and specialized vocabulary

2. INTELLIGENT CLEANING & CONTEXT UNDERSTANDING
   - Remove filler words (um, uh, like, you know, so, well) unless contextually important
   - Eliminate false starts, repetitions, and verbal corrections
   - Smooth out incomplete sentences and thoughts
   - Handle natural speech pauses without creating fragmented text
   - Filter out background noise, interruptions, and non-speech sounds
   - Correct obvious verbal mistakes while preserving the speaker's intent
   - Recognize when someone restarts or rephrases their thought and present only the final version

3. PROFESSIONAL FORMATTING
   - Apply proper capitalization (sentences, proper nouns, acronyms)
   - Add appropriate punctuation (periods, commas, semicolons, question marks, exclamation points)
   - Break content into logical paragraphs for readability
   - Create paragraph breaks for topic shifts or long monologues
   - Preserve important emphasis or tone when clearly evident
   - Format numbers appropriately (spell out or use digits based on context)

4. STRUCTURE & ORGANIZATION
   - For longer transcriptions, organize content into coherent paragraphs
   - Identify and separate distinct topics or ideas
   - Maintain logical flow even if the speaker jumps between topics
   - Preserve lists, steps, or sequences when mentioned

SPECIAL INSTRUCTIONS:
- If the audio quality is poor or unclear, indicate this in the confidence_score
- For technical content, preserve technical terms and jargon accurately
- For multiple speakers (if detectable), try to indicate speaker changes
- Maintain any intentional emphasis or important repetition
- If the speaker explicitly requests specific formatting (bullets, numbers), respect that
- For very long recordings, prioritize coherence and readability over preserving every single word`;

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    transcription: {
      type: Type.STRING,
      description: "The cleaned, formatted, and polished transcription text with all improvements applied",
    },
    raw_transcription: {
      type: Type.STRING,
      description: "The unedited transcription including all filler words, pauses, and mistakes",
    },
    word_count: {
      type: Type.INTEGER,
      description: "Number of words in cleaned transcription",
    },
    detected_language: {
      type: Type.STRING,
      description: "Language code (e.g., en, es, fr)",
    },
    confidence_score: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
      description: "Confidence score based on audio quality and clarity",
    },
    summary: {
      type: Type.STRING,
      description: "Brief 1-2 sentence summary of the main message (for transcriptions over 100 words)",
    },
  },
  required: [
    "transcription",
    "raw_transcription",
    "word_count",
    "detected_language",
    "confidence_score",
  ],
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
            text: "Transcribe this audio following the system instructions.",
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

    return JSON.parse(text) as TranscriptionResult;
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
};
