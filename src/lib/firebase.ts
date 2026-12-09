import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore } from 'firebase/firestore'
import { getAnalytics, isSupported } from 'firebase/analytics'

/*
 * Firebase project connection.
 *
 * A Firebase web config is not a secret: it is sent to every browser that
 * opens the app. Access is protected by firestore.rules and Firebase Auth.
 * The project's config is built in, so deployments work without extra setup;
 * VITE_FIREBASE_* variables (.env.local or the host's settings) override it,
 * e.g. to point a copy of the app at a test project.
 */
const PROJECT = {
  apiKey: 'AIzaSyA5o63w_eIG9j42Th7SME7QLC-tEU0YUVI',
  authDomain: 'inventory-9cd7d.firebaseapp.com',
  projectId: 'inventory-9cd7d',
  storageBucket: 'inventory-9cd7d.firebasestorage.app',
  messagingSenderId: '1060522760118',
  appId: '1:1060522760118:web:f942ae2b4e92e3f2bc9317',
  measurementId: 'G-2PG9RQ9WVP',
}

const env = import.meta.env
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || PROJECT.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || PROJECT.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || PROJECT.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || PROJECT.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || PROJECT.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || PROJECT.appId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || PROJECT.measurementId,
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
/** Optional form fields may be undefined; Firestore skips them instead of rejecting the write. */
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true })

/** Analytics only loads where the browser supports it (not in tests or some privacy modes). */
export const analytics = isSupported()
  .then((ok) => (ok && firebaseConfig.measurementId ? getAnalytics(app) : null))
  .catch(() => null)
