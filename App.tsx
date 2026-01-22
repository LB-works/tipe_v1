import React, { useState, useRef, useEffect } from 'react';
import { transcribeAudio } from './services/geminiService';
import { AppState, TranscriptionResult } from './types';
import MicrophoneVisualizer from './components/MicrophoneVisualizer';
import ResultsView from './components/ResultsView';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // MediaRecorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start();
      setAppState(AppState.RECORDING);
      setError(null);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError("Could not access microphone. Please ensure permissions are granted.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && appState === AppState.RECORDING) {
      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' }); // Use generic webm or check mimeType
        processAudio(audioBlob);
        
        // Stop all tracks to release microphone
        const tracks = mediaRecorderRef.current?.stream.getTracks();
        tracks?.forEach(track => track.stop());
      };
      mediaRecorderRef.current.stop();
      setAppState(AppState.PROCESSING);
    }
  };

  const processAudio = async (audioBlob: Blob) => {
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        // Remove the data URL prefix (e.g., "data:audio/webm;base64,")
        const base64Content = base64String.split(',')[1];
        const mimeType = base64String.split(';')[0].split(':')[1];

        try {
          const transcription = await transcribeAudio(base64Content, mimeType);
          setResult(transcription);
          setAppState(AppState.SUCCESS);
        } catch (err: any) {
          setError(err.message || "Failed to transcribe audio.");
          setAppState(AppState.ERROR);
        }
      };
    } catch (err) {
      setError("Error processing audio file.");
      setAppState(AppState.ERROR);
    }
  };

  const resetApp = () => {
    setAppState(AppState.IDLE);
    setResult(null);
    setError(null);
    audioChunksRef.current = [];
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
               <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white">
                  <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
                  <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">ClearSpeak AI</h1>
          </div>
          <div className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">
            Gemini 3 Powered
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 relative">
        
        {/* Error Notification */}
        {error && (
          <div className="absolute top-6 left-1/2 transform -translate-x-1/2 w-full max-w-md bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg shadow-sm flex items-center gap-2 animate-in slide-in-from-top-4 fade-in">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-800">Dismiss</button>
          </div>
        )}

        {/* State: IDLE or RECORDING */}
        {(appState === AppState.IDLE || appState === AppState.RECORDING) && (
          <div className="text-center max-w-lg w-full">
            <h2 className="text-3xl font-bold text-slate-800 mb-2">
              {appState === AppState.RECORDING ? "Listening..." : "Intelligent Transcription"}
            </h2>
            <p className="text-slate-500 mb-10 text-lg">
              {appState === AppState.RECORDING 
                ? "Speak clearly. Click stop when finished." 
                : "Transform your voice into clean, professional text."}
            </p>
            
            <div className="flex flex-col items-center justify-center">
              <MicrophoneVisualizer isRecording={appState === AppState.RECORDING} />
              
              <button
                onClick={appState === AppState.RECORDING ? stopRecording : startRecording}
                className={`
                  group relative flex items-center justify-center px-8 py-4 text-lg font-semibold rounded-full shadow-lg transition-all duration-300 transform hover:-translate-y-1
                  ${appState === AppState.RECORDING 
                    ? 'bg-white border-2 border-red-500 text-red-600 hover:bg-red-50 w-48' 
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-500/30 w-48'
                  }
                `}
              >
                {appState === AppState.RECORDING ? (
                  <>
                     <span className="w-3 h-3 bg-red-500 rounded-sm mr-2 animate-pulse"></span>
                     Stop
                  </>
                ) : (
                  <>
                    <span>Start Recording</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* State: PROCESSING */}
        {appState === AppState.PROCESSING && (
           <div className="text-center">
             <div className="relative w-24 h-24 mx-auto mb-8">
                <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
             </div>
             <h2 className="text-2xl font-bold text-slate-800 mb-2">Transcribing Audio</h2>
             <p className="text-slate-500 animate-pulse">Analyzing context and formatting text...</p>
           </div>
        )}

        {/* State: SUCCESS */}
        {appState === AppState.SUCCESS && result && (
          <ResultsView result={result} onReset={resetApp} />
        )}
         {/* State: ERROR (Visual fallback if error persists) */}
         {appState === AppState.ERROR && !result && (
            <div className="text-center">
                <button 
                  onClick={resetApp}
                  className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Try Again
                </button>
            </div>
        )}

      </main>

      <footer className="py-6 text-center text-slate-400 text-sm">
        <p>&copy; {new Date().getFullYear()} ClearSpeak AI. Powered by Google Gemini.</p>
      </footer>
    </div>
  );
};

export default App;
