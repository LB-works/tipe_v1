import React, { useState } from 'react';
import { TranscriptionResult } from '../types';

interface ResultsViewProps {
  result: TranscriptionResult;
  onReset: () => void;
}

const ResultsView: React.FC<ResultsViewProps> = ({ result, onReset }) => {
  const [activeTab, setActiveTab] = useState<'clean' | 'raw'>('clean');

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    // Could add a toast notification here
  };

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Summary Card (if available) */}
      {result.summary && (
        <div className="mb-6 bg-indigo-50 border border-indigo-100 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-indigo-900 uppercase tracking-wide mb-2">Summary</h3>
          <p className="text-indigo-800 text-lg leading-relaxed">{result.summary}</p>
        </div>
      )}

      {/* Main Content Area */}
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100">
        
        {/* Header / Tabs */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex space-x-1 bg-slate-200/50 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('clean')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                activeTab === 'clean' 
                  ? 'bg-white text-slate-900 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              Cleaned Text
            </button>
            <button
              onClick={() => setActiveTab('raw')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                activeTab === 'raw' 
                  ? 'bg-white text-slate-900 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              Raw Input
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => copyToClipboard(activeTab === 'clean' ? result.transcription : result.raw_transcription)}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"
              title="Copy to clipboard"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.381a9.06 9.06 0 001.5-1.242l2.5-2.5m-3.75 3.75h-.75A9.06 9.06 0 0113.5 17.25m-7.5-10.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm19.5 0a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Text Content */}
        <div className="p-6 md:p-8 min-h-[300px] max-h-[60vh] overflow-y-auto">
          {activeTab === 'clean' ? (
             <div className="prose prose-slate prose-lg max-w-none text-slate-700 leading-relaxed whitespace-pre-wrap">
               {result.transcription}
             </div>
          ) : (
            <div className="prose prose-slate max-w-none text-slate-500 italic whitespace-pre-wrap">
              {result.raw_transcription}
            </div>
          )}
        </div>

        {/* Footer Metrics */}
        <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Word Count</p>
            <p className="text-lg font-bold text-slate-800">{result.word_count}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Language</p>
            <p className="text-lg font-bold text-slate-800 uppercase">{result.detected_language}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Confidence</p>
            <div className="flex items-center space-x-2">
              <span className={`inline-block w-3 h-3 rounded-full ${
                result.confidence_score === 'high' ? 'bg-green-500' :
                result.confidence_score === 'medium' ? 'bg-yellow-500' : 'bg-red-500'
              }`}></span>
              <p className="text-lg font-bold text-slate-800 capitalize">{result.confidence_score}</p>
            </div>
          </div>
          <div className="flex justify-end items-center">
             <button 
                onClick={onReset}
                className="text-sm font-medium text-slate-600 hover:text-slate-900 underline decoration-slate-300 hover:decoration-slate-900 underline-offset-4"
             >
                Start New Recording
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResultsView;
