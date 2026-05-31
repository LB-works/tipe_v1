import React, { useEffect, useState } from 'react';
import { TranscriptionResult } from '../types';
import { auth } from '../services/firebaseService';
import { fetchTranscriptionsFromFirestore, deleteTranscriptionFromFirestore } from '../services/transcriptionDb';
import { onAuthStateChanged } from 'firebase/auth';

interface HistoryViewProps {
  onSelect: (result: TranscriptionResult) => void;
}

type UnifiedHistoryItem = TranscriptionResult & { id: string; timestamp: string };

const HistoryView: React.FC<HistoryViewProps> = ({ onSelect }) => {
  const [history, setHistory] = useState<UnifiedHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currUser) => {
      setUser(currUser);
    });
    return () => unsubscribe();
  }, []);

  const loadHistory = async () => {
    setLoading(true);
    try {
      if (user) {
        const cloudData = await fetchTranscriptionsFromFirestore();
        setHistory(cloudData);
      } else {
        const localData = JSON.parse(localStorage.getItem('tipe_history') || '[]');
        setHistory(localData);
      }
    } catch (err) {
      console.error('Failed to load transcription history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [user]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this transcription?')) {
      return;
    }

    try {
      if (user) {
        await deleteTranscriptionFromFirestore(id);
      } else {
        const localData = JSON.parse(localStorage.getItem('tipe_history') || '[]');
        const filtered = localData.filter((item: any) => item.id !== id);
        localStorage.setItem('tipe_history', JSON.stringify(filtered));
      }
      // Instantly filter out deleted item in UI
      setHistory(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      console.error('Error deleting history item:', err);
      alert('Failed to delete history item. Please try again.');
    }
  };

  const formatDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="w-12 h-12 border-4 border-indigo-150 border-t-indigo-650 rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-slate-500 text-sm">Retrieving your transcriptions...</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-20 animate-in fade-in">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-slate-400">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-slate-800">No transcriptions saved</h3>
        <p className="text-slate-500 text-sm mt-1">Your saved history from recordings will be here.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-4 sm:mb-6 px-1">
        {user ? 'Cloud Sync History' : 'Local History'}
      </h2>
      <div className="grid gap-3 sm:gap-4">
        {history.map((item) => (
          <div
            key={item.id}
            onClick={() => onSelect(item)}
            className="w-full text-left bg-white p-4 sm:p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all group cursor-pointer relative"
          >
            <div className="flex justify-between items-start mb-2 sm:mb-3 pr-10">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 text-[9px] sm:text-[10px] font-black uppercase rounded border border-indigo-100">
                  {item.selected_tone}
                </span>
                <span className="text-[11px] sm:text-xs text-slate-400 font-medium">{formatDate(item.timestamp)}</span>
              </div>
            </div>
            
            {/* Absolute-positioned action button suite */}
            <div className="absolute right-4 top-4 sm:right-6 sm:top-6 flex items-center gap-2">
              <button
                onClick={(e) => handleDelete(e, item.id)}
                className="p-1.5 text-slate-350 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                title="Delete transcription"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                </svg>
              </button>
            </div>

            <p className="text-slate-800 font-medium text-sm sm:text-base line-clamp-2 leading-relaxed pr-6">
              {item.refined_text}
            </p>
            <div className="mt-3 sm:mt-4 flex items-center gap-3 sm:gap-4 text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <span>{item.metadata.word_count} words</span>
              <span>{item.metadata.detected_language}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryView;
