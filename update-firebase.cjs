const fs = require('fs');

const configRaw = fs.readFileSync('firebase-applet-config.json', 'utf8');
const config = JSON.parse(configRaw);

let firebaseCode = fs.readFileSync('src/lib/firebase.ts', 'utf8');

const oldConfigCode = `export function getSavedFirebaseConfig(): FirebaseConfig | null {
  // Always default to the user's specific credentials directly as requested
  return {
    apiKey: "AIzaSyB6v48PgWAgu7hkaFpjP8TfGX7obv1O1wo",
    projectId: "dnl-group-d6bd9",
    authDomain: "dnl-group-d6bd9.firebaseapp.com",
    storageBucket: "dnl-group-d6bd9.firebasestorage.app",
    messagingSenderId: "185107610010",
    appId: "1:185107610010:web:29992b8b49666d22302223",
    measurementId: "G-HM6BH4W3NR"
  };
}`;

const newConfigCode = `export function getSavedFirebaseConfig(): FirebaseConfig | null {
  return {
    apiKey: "${config.apiKey}",
    projectId: "${config.projectId}",
    authDomain: "${config.authDomain}",
    storageBucket: "${config.storageBucket}",
    messagingSenderId: "${config.messagingSenderId}",
    appId: "${config.appId}"
  };
}`;

firebaseCode = firebaseCode.replace(oldConfigCode, newConfigCode);

const oldInitDb = `export function getFirestoreDb(): Firestore {
  if (firestoreDbInstance) return firestoreDbInstance;
  const app = initFirebase();
  firestoreDbInstance = getFirestore(app);
  return firestoreDbInstance;
}`;

const newInitDb = `export function getFirestoreDb(): Firestore {
  if (firestoreDbInstance) return firestoreDbInstance;
  const app = initFirebase();
  firestoreDbInstance = initializeFirestore(app, {
    databaseId: "${config.firestoreDatabaseId || '(default)'}"
  });
  return firestoreDbInstance;
}`;

if (config.firestoreDatabaseId && config.firestoreDatabaseId !== "(default)") {
  firebaseCode = firebaseCode.replace(oldInitDb, newInitDb);
}

fs.writeFileSync('src/lib/firebase.ts', firebaseCode);
