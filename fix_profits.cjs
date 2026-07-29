const fs = require('fs');

const file = 'src/profitsUtils.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  'storeRate: p.rate || 1',
  'storeRate: p.exchangeRate || 1'
);

fs.writeFileSync(file, content);
console.log("Fixed profitsUtils");
