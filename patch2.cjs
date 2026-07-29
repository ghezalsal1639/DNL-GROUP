const fs = require('fs');
let code = fs.readFileSync('src/lib/firebase.ts', 'utf8');

const oldCode = `    const colRef = collection(db, 'system_config');
    const snapshot = await getDocs(colRef);
    snapshot.forEach((doc) => {
      if (doc.id === 'nextId') {
        const val = doc.data().value;
        if (val) {
          localStorage.setItem('nextId', String(val));
        }
      }
    });`;

const newCode = `    const colRef = collection(db, 'system_config');
    const snapshot = await getDocs(colRef);
    snapshot.forEach((doc) => {
      if (doc.id === 'nextId') {
        const val = doc.data().value;
        if (val) {
          localStorage.setItem('nextId', String(val));
        }
      }
      if (doc.id === 'companyLogo') {
        const val = doc.data().value;
        const updatedAt = doc.data().updatedAt;
        if (val) {
          localStorage.setItem('company_logo', val);
        }
        if (updatedAt) {
          localStorage.setItem('company_logo_updatedAt', String(updatedAt));
        }
      }
    });`;

code = code.replace(oldCode, newCode);
fs.writeFileSync('src/lib/firebase.ts', code);
