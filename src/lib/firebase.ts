import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';

const getEnv = (key: string) => {
  return process.env[key] || (import.meta as any).env?.[`VITE_${key}`] || "";
};

const firebaseConfig = {
  apiKey: getEnv('FIREBASE_API_KEY') || "AIzaSyCpCdDYyeiBb2SLwJPVLILoDBOXLV9xBhY",
  authDomain: getEnv('FIREBASE_AUTH_DOMAIN') || "go-fast-be535.firebaseapp.com",
  projectId: getEnv('FIREBASE_PROJECT_ID') || "go-fast-be535",
  storageBucket: getEnv('FIREBASE_STORAGE_BUCKET') || "go-fast-be535.firebasestorage.app",
  messagingSenderId: getEnv('FIREBASE_MESSAGING_SENDER_ID') || "549458674614",
  appId: getEnv('FIREBASE_APP_ID') || "1:549458674614:web:e5f1110fe52a872e457717",
  measurementId: getEnv('FIREBASE_MEASUREMENT_ID') || "G-XTEDVV9FCB"
};

export const hasValidFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.apiKey !== 'dummy');

// Initialize Firebase only if the config is somewhat valid to avoid crashes
const app = getApps().length > 0 ? getApp() : (hasValidFirebaseConfig ? initializeApp(firebaseConfig) : null);
export const auth = app ? getAuth(app) : null;

let firestoreDb = null;
if (app) {
  firestoreDb = getFirestore(app);
  
  // Suppress Firebase network/offline errors from cluttering the console
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const msg = args.join(' ');
    if (msg.includes('Could not reach Cloud Firestore backend') || msg.includes('[code=unavailable]')) {
      return;
    }
    originalConsoleError(...args);
  };
}
export const db = firestoreDb;
