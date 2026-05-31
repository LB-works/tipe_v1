import React, { useState } from 'react';
import { TranscriptionResult, Tone } from '../types';
import { refineText } from '../services/geminiService';

interface ResultsViewProps {
  result: TranscriptionResult;
  onReset: () => void;
  onUpdate?: (updatedResult: TranscriptionResult) => void;
}

const ResultsView: React.FC<ResultsViewProps> = ({ result, onReset, onUpdate }) => {
  const [activeTab, setActiveTab] = useState<'refined' | 'raw'>('refined');
  const [refinedTexts, setRefinedTexts] = useState<Record<string, string>>({
    [result.selected_tone]: result.refined_text
  });
  const [rawText, setRawText] = useState<string>(result.raw_transcript);
  const [currentTone, setCurrentTone] = useState<Tone>(result.selected_tone);
  const [isRefining, setIsRefining] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).filter(Boolean).length;
  };

  const handleToneChange = async (tone: Tone) => {
    if (refinedTexts[tone]) {
      setCurrentTone(tone);
      setActiveTab('refined');
      
      // Update parent state
      if (onUpdate) {
        onUpdate({
          ...result,
          refined_text: refinedTexts[tone],
          selected_tone: tone,
          raw_transcript: rawText
        });
      }
      return;
    }

    setIsRefining(true);
    try {
      const newRefinedText = await refineText(rawText, tone);
      setRefinedTexts(prev => ({ ...prev, [tone]: newRefinedText }));
      setCurrentTone(tone);
      setActiveTab('refined');
      
      // Update parent state
      if (onUpdate) {
        onUpdate({
          ...result,
          refined_text: newRefinedText,
          selected_tone: tone,
          raw_transcript: rawText
        });
      }
    } catch (error) {
      console.error("Failed to refine text:", error);
    } finally {
      setIsRefining(false);
    }
  };

  const handleRefinedTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setRefinedTexts(prev => {
      const next = { ...prev, [currentTone]: val };
      if (onUpdate) {
        onUpdate({
          ...result,
          refined_text: val,
          selected_tone: currentTone,
          raw_transcript: rawText
        });
      }
      return next;
    });
  };

  const handleRawTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setRawText(val);
    if (onUpdate) {
      onUpdate({
        ...result,
        raw_transcript: val,
        refined_text: refinedTexts[currentTone] || '',
        selected_tone: currentTone
      });
    }
  };

  const tones: { id: Tone; label: string; icon: string }[] = [
    { id: "Professional", label: "Professional", icon: "💼" },
    { id: "Casual", label: "Casual", icon: "💬" },
    { id: "Bullets", label: "Bullets", icon: "📝" },
    { id: "Technical", label: "Technical", icon: "💻" },
    { id: "Prompt", label: "AI Prompt", icon: "🤖" },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Tone Selection Bar */}
      <div className="mb-6 flex flex-wrap justify-center gap-2 sm:gap-3 px-1.5 sm:px-0">
        {tones.map((tone) => (
          <button
            key={tone.id}
            onClick={() => handleToneChange(tone.id)}
            disabled={isRefining}
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5 sm:gap-2 shadow-sm ${
              currentTone === tone.id
                ? 'bg-indigo-600 text-white shadow-indigo-200'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-100'
            } ${isRefining ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span>{tone.icon}</span>
            {tone.label}
            {isRefining && currentTone === tone.id && (
              <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            )}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-100 relative">
        
        {isRefining && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="font-bold text-indigo-600 animate-pulse">Refining to {currentTone}...</p>
            </div>
          </div>
        )}

        {/* Header / Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between px-4 sm:px-8 py-3.5 sm:py-5 border-b border-slate-100 bg-slate-50/50 gap-3 sm:gap-0">
          <div className="flex space-x-1 bg-slate-200/50 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('refined')}
              className={`flex-1 sm:flex-initial text-center px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-all ${
                activeTab === 'refined' 
                  ? 'bg-white text-indigo-600 shadow-md' 
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              Refined
            </button>
            <button
              onClick={() => setActiveTab('raw')}
              className={`flex-1 sm:flex-initial text-center px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-all ${
                activeTab === 'raw' 
                  ? 'bg-white text-indigo-600 shadow-md' 
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              Raw
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            <div className="flex items-center gap-1 text-xs text-slate-400 font-semibold select-none">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5 text-slate-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
              </svg>
              <span>Editable</span>
            </div>
            
            <button
              onClick={() => copyToClipboard(activeTab === 'refined' ? (refinedTexts[currentTone] || '') : rawText)}
              className="flex items-center justify-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl font-bold transition-all text-xs sm:text-sm animate-none"
              title="Copy to clipboard"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.381a9.06 9.06 0 001.5-1.242l2.5-2.5m-3.75 3.75h-.75A9.06 9.06 0 0113.5 17.25m-7.5-10.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm19.5 0a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0z" />
              </svg>
              Copy
            </button>
          </div>
        </div>

        {/* Text Content */}
        <div className="p-4 sm:p-8 md:p-10 min-h-[300px] sm:min-h-[350px] bg-white flex flex-col">
          {activeTab === 'refined' ? (
            <textarea
              value={refinedTexts[currentTone] || ''}
              onChange={handleRefinedTextChange}
              disabled={isRefining}
              placeholder="Refining text..."
              className="w-full flex-grow min-h-[300px] sm:min-h-[350px] focus:outline-none focus:ring-0 border-0 p-0 text-slate-800 leading-relaxed font-sans font-medium text-base sm:text-lg resize-none placeholder:text-slate-350 focus:border-transparent focus:ring-offset-0"
            />
          ) : (
            <textarea
              value={rawText}
              onChange={handleRawTextChange}
              placeholder="Raw transcript..."
              className="w-full flex-grow min-h-[300px] sm:min-h-[350px] focus:outline-none focus:ring-0 border-0 p-0 text-slate-500 italic font-mono text-xs sm:text-sm leading-relaxed resize-none placeholder:text-slate-300 focus:border-transparent focus:ring-offset-0"
            />
          )}
        </div>

        {/* Footer Metrics */}
        <div className="bg-slate-50/80 border-t border-slate-100 px-4 sm:px-8 py-4 sm:py-6 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 sm:gap-6">
          <div className="flex items-center justify-between sm:justify-start gap-6 sm:gap-8">
            <div>
              <p className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-0.5 sm:mb-1">Word Count</p>
              <p className="text-xs sm:text-sm font-bold text-slate-500">
                {getWordCount(activeTab === 'refined' ? (refinedTexts[currentTone] || '') : rawText)} words
              </p>
            </div>
            <div>
              <p className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-black tracking-widest mb-0.5 sm:mb-1">Language</p>
              <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase">{result.metadata.detected_language}</p>
            </div>
          </div>
          <div className="flex justify-stretch sm:justify-end items-center">
             <button 
                onClick={onReset}
                className="w-full sm:w-auto px-6 py-2.5 sm:py-3 bg-slate-900 text-white rounded-xl font-bold text-xs sm:text-sm hover:bg-indigo-600 transition-all shadow-lg text-center"
             >
                New Recording
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResultsView;
