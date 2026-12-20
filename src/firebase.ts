import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * Initialize Firebase using the project web config.
 * Note: The web config object is public by design. Actual data security is
 * enforced on the backend by `firestore.rules`, never by hiding these values.
 */
const app = initializeApp(firebaseConfig);

// Explicitly pass the configured Firestore database ID (never assume "(default)").
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Configure Google Sign-In provider and always allow account selection so
// mentors and students can easily switch Gmail accounts while testing.
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Startup connectivity check to catch offline/misconfigured Firestore settings early.
 */
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
