import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Using initializeFirestore with experimentalForceLongPolling to avoid [code=unavailable] errors
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth();
export const googleProvider = new GoogleAuthProvider();

// Diagnostic connection test
async function testConnection() {
  try {
    // Try to get a dummy doc from server to verify connection
    await getDocFromServer(doc(db, '_connection_test_', 'check'));
    console.log("Firestore connection successful");
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('offline')) {
        console.error("Firestore is offline. Please check network.");
      } else {
        console.error("Firestore connection error:", error.message);
      }
    }
  }
}

testConnection();
