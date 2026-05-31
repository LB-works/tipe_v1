export type Tone = "Professional" | "Casual" | "Bullets" | "Technical" | "Prompt";

export interface TranscriptionResult {
  raw_transcript: string;
  refined_text: string;
  selected_tone: Tone;
  metadata: {
    word_count: number;
    detected_language: string;
  };
}

export enum AppState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  SELECT_TONE = 'SELECT_TONE',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}
