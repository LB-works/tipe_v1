import { collection, doc, setDoc, query, where, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebaseService';
import { TranscriptionResult } from '../types';

export interface SavedTranscription extends TranscriptionResult {
  id: string;
  userId: string;
  timestamp: string;
}

export async function saveTranscriptionToFirestore(res: TranscriptionResult, id?: string): Promise<SavedTranscription> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be authenticated to save to Firestore');
  }

  const tid = id || Date.now().toString();
  const timestamp = new Date().toISOString();

  const data: SavedTranscription = {
    ...res,
    id: tid,
    userId: currentUser.uid,
    timestamp: timestamp
  };

  try {
    await setDoc(doc(db, 'transcriptions', tid), data);
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transcriptions/${tid}`);
  }
}

export async function fetchTranscriptionsFromFirestore(): Promise<SavedTranscription[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return [];
  }

  try {
    const q = query(
      collection(db, 'transcriptions'),
      where('userId', '==', currentUser.uid)
    );
    const querySnapshot = await getDocs(q);
    const results: SavedTranscription[] = [];
    querySnapshot.forEach((doc) => {
      results.push(doc.data() as SavedTranscription);
    });
    
    return results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transcriptions');
  }
}

export async function deleteTranscriptionFromFirestore(id: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be authenticated to delete from Firestore');
  }

  try {
    await deleteDoc(doc(db, 'transcriptions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `transcriptions/${id}`);
  }
}

export async function syncLocalHistoryToFirestore(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) return;

  try {
    const local = JSON.parse(localStorage.getItem('tipe_history') || '[]');
    if (local.length === 0) return;

    const batch = writeBatch(db);
    let count = 0;
    
    for (const item of local.slice(0, 25)) {
      if (!item.userId) {
        const tid = item.id || (Date.now().toString() + Math.random().toString(36).substring(2, 7));
        const data: SavedTranscription = {
          raw_transcript: item.raw_transcript,
          refined_text: item.refined_text,
          selected_tone: item.selected_tone,
          id: tid,
          userId: currentUser.uid,
          timestamp: item.timestamp || new Date().toISOString(),
          metadata: item.metadata || { word_count: 0, detected_language: 'en' }
        };
        batch.set(doc(db, 'transcriptions', tid), data);
        count++;
      }
    }
    
    if (count > 0) {
      await batch.commit();
      // Clear out unmigrated ones now that they are pushed to database
      localStorage.setItem('tipe_history', '[]');
    }
  } catch (error) {
    console.error("Local sync warning: ", error);
  }
}
