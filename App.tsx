import React, { useState, useRef, useEffect } from 'react';
import { transcribeAudio } from './services/geminiService';
import { AppState, TranscriptionResult, Tone } from './types';
import MicrophoneVisualizer from './components/MicrophoneVisualizer';
import AudioVisualizer from './components/AudioVisualizer';
import ResultsView from './components/ResultsView';
import HistoryView from './components/HistoryView';
import { useTranscriptionDraft } from './hooks/useTranscriptionDraft';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, testConnection } from './services/firebaseService';
import { saveTranscriptionToFirestore, syncLocalHistoryToFirestore } from './services/transcriptionDb';
import AuthScreen from './components/AuthScreen';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [currentView, setCurrentView] = useState<'home' | 'history' | 'auth'>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  
  const { draft, setDraft, clearDraft } = useTranscriptionDraft('tipe_active_result');

  // Monitor Auth state & auto-sync local history to firestore for authenticated sessions
  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthChecking(false);
      if (currentUser) {
        await syncLocalHistoryToFirestore();
      }
    });
    return () => unsubscribe();
  }, []);

  // Initialize from draft if it exists and we're idle
  useEffect(() => {
    if (draft && appState === AppState.IDLE) {
      try {
        const parsed = JSON.parse(draft);
        setResult(parsed);
        setAppState(AppState.SUCCESS);
      } catch (e) {
        console.error("Failed to parse draft", e);
      }
    }
  }, [draft, appState]);

  // Sync result to draft
  useEffect(() => {
    if (result) {
      setDraft(JSON.stringify(result));
    }
  }, [result, setDraft]);
  
  // MediaRecorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStream(stream);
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
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        processAudio(audioBlob);
        
        const tracks = mediaRecorderRef.current?.stream.getTracks();
        tracks?.forEach(track => track.stop());
        setStream(null);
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
        const base64Content = base64String.split(',')[1];
        const mimeType = base64String.split(';')[0].split(':')[1];

        try {
          const transcription = await transcribeAudio(base64Content, mimeType);
          setResult(transcription);
          saveToHistory(transcription);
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

  const saveToHistory = async (res: TranscriptionResult) => {
    try {
      if (auth.currentUser) {
        await saveTranscriptionToFirestore(res);
      } else {
        const history = JSON.parse(localStorage.getItem('tipe_history') || '[]');
        const newEntry = {
          ...res,
          id: Date.now().toString(),
          timestamp: new Date().toISOString(),
        };
        const updatedHistory = [newEntry, ...history].slice(0, 50); // Keep last 50
        localStorage.setItem('tipe_history', JSON.stringify(updatedHistory));
      }
    } catch (e) {
      console.error("Failed to save history", e);
    }
  };

  const resetApp = () => {
    setAppState(AppState.IDLE);
    setResult(null);
    setError(null);
    setStream(null);
    setCurrentView('home');
    clearDraft();
    audioChunksRef.current = [];
  };

  const resetAndRecord = async () => {
    setResult(null);
    setError(null);
    setStream(null);
    setCurrentView('home');
    clearDraft();
    audioChunksRef.current = [];
    await startRecording();
  };

  const handleSelectHistoryItem = (res: TranscriptionResult) => {
    setResult(res);
    setAppState(AppState.SUCCESS);
    setCurrentView('home');
  };

  const tones: { id: Tone; label: string; icon: string; desc: string }[] = [
    { id: "Professional", label: "Professional", icon: "💼", desc: "Formal, clean, and grammatically perfect." },
    { id: "Casual", label: "Casual", icon: "💬", desc: "Natural flow, readable but conversational." },
    { id: "Bullets", label: "Bullet Points", icon: "📝", desc: "Action-oriented summary and key tasks." },
    { id: "Technical", label: "Technical", icon: "💻", desc: "Precise terms, code, and structural clarity." },
    { id: "Prompt", label: "AI Prompt", icon: "🤖", desc: "Convert speech to a detailed, structured prompt for AI agents." },
  ];

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans text-slate-900">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm font-semibold text-slate-500 animate-pulse">Initializing Tipe workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-4 sm:space-x-8">
            <div className="flex items-center space-x-2 sm:space-x-3 cursor-pointer" onClick={() => { setCurrentView('home'); resetApp(); }}>
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white">
                    <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
                    <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" />
                </svg>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">Tipe</h1>
            </div>

            <nav className="flex items-center space-x-1">
              <button 
                onClick={() => setCurrentView('home')}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-xl transition-all ${currentView === 'home' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
              >
                Transcribe
              </button>
              <button 
                onClick={() => setCurrentView('history')}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-xl transition-all ${currentView === 'history' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
              >
                History
              </button>
            </nav>
          </div>

          {/* User state section */}
          {user ? (
            <div className="flex items-center space-x-3">
              <span className="hidden md:inline-flex text-[11px] font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 items-center gap-1.5 animate-in fade-in">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                Cloud Active
              </span>
              <div className="flex items-center gap-2 sm:border-l sm:border-slate-200 sm:pl-3">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-800 leading-none">
                    {user.displayName || user.email?.split('@')[0]}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium leading-none mt-1">Cloud Sync</p>
                </div>
                <button
                  onClick={async () => {
                    if (confirm('Sign out of Tipe AI? Any future sessions will be saved locally.')) {
                      await signOut(auth);
                      setCurrentView('home');
                    }
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-650 text-slate-600 text-xs font-bold rounded-xl transition-all"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="hidden md:inline-block text-[11px] text-slate-400 font-bold select-none">Guest Sandbox</span>
              <button
                onClick={() => setCurrentView('auth')}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold rounded-xl border transition-all ${
                  currentView === 'auth'
                    ? 'bg-indigo-50 border-indigo-100 text-indigo-600'
                    : 'bg-indigo-600 text-white border-transparent hover:bg-indigo-700 shadow-sm'
                }`}
              >
                Sign Up / In
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 relative">
        
        {/* Error Notification */}
        {error && (
          <div className="absolute top-6 left-1/2 transform -translate-x-1/2 w-full max-w-md bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg shadow-sm flex items-center gap-2 animate-in slide-in-from-top-4 fade-in z-50">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-800">Dismiss</button>
          </div>
        )}

        {/* View: AUTHENTICATION */}
        {currentView === 'auth' && (
          <AuthScreen onSuccess={() => setCurrentView('home')} />
        )}

        {/* State: IDLE or RECORDING */}
        {currentView === 'home' && (appState === AppState.IDLE || appState === AppState.RECORDING) && (
          <div className="text-center max-w-2xl w-full">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-800 mb-2 tracking-tight">
              {appState === AppState.RECORDING ? "Listening..." : "Voice to Refined Text"}
            </h2>
            <p className="text-slate-500 mb-6 sm:mb-8 text-base sm:text-lg">
              {appState === AppState.RECORDING 
                ? "Speak clearly. Tipe is capturing every detail." 
                : "Start transcribing your thoughts into refined text."}
            </p>
            
            <div className="flex flex-col items-center justify-center">
              {appState === AppState.RECORDING ? (
                <AudioVisualizer mediaStream={stream} />
              ) : (
                <MicrophoneVisualizer isRecording={false} />
              )}
              
              <button
                onClick={appState === AppState.RECORDING ? stopRecording : startRecording}
                className={`
                  group relative flex items-center justify-center px-10 py-5 text-xl font-bold rounded-full shadow-xl transition-all duration-300 transform hover:-translate-y-1
                  ${appState === AppState.RECORDING 
                    ? 'bg-white border-2 border-red-500 text-red-600 hover:bg-red-50 w-56' 
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-500/40 w-56'
                  }
                `}
              >
                {appState === AppState.RECORDING ? (
                  <>
                     <span className="w-3 h-3 bg-red-500 rounded-sm mr-3 animate-pulse"></span>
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
        {currentView === 'home' && appState === AppState.PROCESSING && (
           <div className="text-center">
             <div className="relative w-24 h-24 mx-auto mb-8">
                <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
             </div>
             <h2 className="text-2xl font-bold text-slate-800 mb-2">Tipe is Transcribing...</h2>
             <p className="text-slate-500 animate-pulse">Analyzing context and formatting text...</p>
           </div>
        )}

        {/* State: SUCCESS */}
        {currentView === 'home' && appState === AppState.SUCCESS && result && (
          <ResultsView result={result} onReset={resetAndRecord} onUpdate={setResult} />
        )}

        {/* View: HISTORY */}
        {currentView === 'history' && (
          <HistoryView onSelect={handleSelectHistoryItem} />
        )}
         {/* State: ERROR (Visual fallback if error persists) */}
         {currentView === 'home' && appState === AppState.ERROR && !result && (
            <div className="text-center">
                <button 
                  onClick={resetApp}
                  className="mt-6 px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg"
                >
                  Try Again
                </button>
            </div>
         )}

      </main>

    </div>
  );
};

export default App;
