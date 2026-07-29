const fs = require('fs');
let code = fs.readFileSync('src/lib/firebase.ts', 'utf8');

// Replace the system_config sync in syncAllDataBidirectional
const oldSyncNextId = `
    // Sync nextId
    const db = getFirestoreDb();
    const localNextId = parseInt(localStorage.getItem('nextId') || '1', 10);
    const systemConfigRef = doc(db, 'system_config', 'nextId');
    const systemConfigSnap = await getDoc(systemConfigRef);
    let finalNextId = localNextId;
    if (systemConfigSnap.exists()) {
      const cloudNextId = parseInt(systemConfigSnap.data().value || '1', 10);
      if (cloudNextId > localNextId) {
        finalNextId = cloudNextId;
      }
    }
    if (finalNextId > localNextId || !systemConfigSnap.exists()) {
      await setDoc(systemConfigRef, { value: finalNextId.toString() }, { merge: true });
    }
    localStorage.setItem('nextId', finalNextId.toString());`;

const newSyncNextId = `
    // Sync nextId and companyLogo
    const db = getFirestoreDb();
    
    // Sync nextId
    const localNextId = parseInt(localStorage.getItem('nextId') || '1', 10);
    const systemConfigRef = doc(db, 'system_config', 'nextId');
    const systemConfigSnap = await getDoc(systemConfigRef);
    let finalNextId = localNextId;
    if (systemConfigSnap.exists()) {
      const cloudNextId = parseInt(systemConfigSnap.data().value || '1', 10);
      if (cloudNextId > localNextId) {
        finalNextId = cloudNextId;
      }
    }
    if (finalNextId > localNextId || !systemConfigSnap.exists()) {
      await setDoc(systemConfigRef, { value: finalNextId.toString() }, { merge: true });
    }
    localStorage.setItem('nextId', finalNextId.toString());

    // Sync companyLogo
    const logoRef = doc(db, 'system_config', 'companyLogo');
    const logoSnap = await getDoc(logoRef);
    const localLogo = localStorage.getItem('company_logo');
    let finalLogo = localLogo;
    
    if (logoSnap.exists()) {
      const cloudLogo = logoSnap.data().value;
      const cloudUpdatedAt = logoSnap.data().updatedAt || 0;
      const localUpdatedAt = parseInt(localStorage.getItem('company_logo_updatedAt') || '0', 10);
      
      if (cloudUpdatedAt >= localUpdatedAt) {
        finalLogo = cloudLogo;
      } else {
        finalLogo = localLogo;
      }
    }
    
    if (finalLogo) {
       localStorage.setItem('company_logo', finalLogo);
       // Only upload if local is newer or it doesn't exist in cloud
       const localUpdatedAt = parseInt(localStorage.getItem('company_logo_updatedAt') || '0', 10);
       const cloudUpdatedAt = logoSnap.exists() ? (logoSnap.data().updatedAt || 0) : -1;
       if (localUpdatedAt > cloudUpdatedAt || (!logoSnap.exists() && localLogo)) {
          await setDoc(logoRef, { value: finalLogo, updatedAt: localUpdatedAt }, { merge: true });
       }
    }`;

code = code.replace(oldSyncNextId, newSyncNextId);

fs.writeFileSync('src/lib/firebase.ts', code);
