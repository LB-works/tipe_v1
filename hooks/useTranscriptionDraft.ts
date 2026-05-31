import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * useTranscriptionDraft
 * 
 * A custom hook for persisting transcription drafts to localStorage.
 * Auto-saves every 2 seconds if changes are detected.
 * 
 * @param key The localStorage key to use
 * @returns { draft, setDraft, clearDraft }
 */
export const useTranscriptionDraft = (key: string = 'tipe_active_draft') => {
  // Initialize state from localStorage if available
  const [draft, setDraft] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved || '';
    } catch (e) {
      console.error('Failed to load draft from localStorage', e);
      return '';
    }
  });

  const lastSavedDraft = useRef<string>(draft);

  // Auto-save effect: runs every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (draft !== lastSavedDraft.current) {
        try {
          if (draft) {
            localStorage.setItem(key, draft);
          } else {
            localStorage.removeItem(key);
          }
          lastSavedDraft.current = draft;
        } catch (e) {
          console.error('Failed to save draft to localStorage', e);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [draft, key]);

  /**
   * clearDraft
   * Explicitly removes the draft from state and localStorage.
   */
  const clearDraft = useCallback(() => {
    setDraft('');
    lastSavedDraft.current = '';
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.error('Failed to clear draft from localStorage', e);
    }
  }, [key]);

  return { draft, setDraft, clearDraft };
};
