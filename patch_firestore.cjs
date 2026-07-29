const fs = require('fs');
let code = fs.readFileSync('src/lib/firebase.ts', 'utf8');

const oldInitDb = `export function getFirestoreDb(): Firestore {
  if (!firestoreInstance) {
    const app = getFirebaseApp();
    try {
      firestoreInstance = initializeFirestore(app, {
        experimentalForceLongPolling: true,
      });
    } catch (e) {
      // Fallback if already initialized
      firestoreInstance = getFirestore(app);
    }
  }
  return firestoreInstance;
}`;

const newInitDb = `export function getFirestoreDb(): Firestore {
  if (!firestoreInstance) {
    const app = getFirebaseApp();
    try {
      firestoreInstance = initializeFirestore(app, {
        experimentalForceLongPolling: true,
      }, "ai-studio-dnlgroup-a8ef42f1-fe44-49bc-954d-5f0272aae474");
    } catch (e) {
      // Fallback if already initialized
      firestoreInstance = getFirestore(app, "ai-studio-dnlgroup-a8ef42f1-fe44-49bc-954d-5f0272aae474");
    }
  }
  return firestoreInstance;
}`;

code = code.replace(oldInitDb, newInitDb);
fs.writeFileSync('src/lib/firebase.ts', code);
