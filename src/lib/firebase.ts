import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore } from 'firebase/firestore'
import { getAnalytics, isSupported } from 'firebase/analytics'

/*
 * Firebase project connection. Values come from .env.local (see .env.example),
 * so the config is not hard-coded in the source.
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.warn('Firebase config is missing. Copy .env.example to .env.local and fill it in.')
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
/** Optional form fields may be undefined; Firestore skips them instead of rejecting the write. */
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true })

/** Analytics only loads where the browser supports it (not in tests or some privacy modes). */
export const analytics = isSupported()
  .then((ok) => (ok && firebaseConfig.measurementId ? getAnalytics(app) : null))
  .catch(() => null)
