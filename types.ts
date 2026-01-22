export interface TranscriptionResult {
  transcription: string;
  raw_transcription: string;
  word_count: number;
  detected_language: string;
  confidence_score: "high" | "medium" | "low";
  summary?: string;
}

export enum AppState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}
