const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  'payload: { tx },\n        isConfirmed: true,\n        isConfirmed',
  'payload: { tx },\n        isConfirmed'
);

fs.writeFileSync(file, content);
console.log("Fixed syntax error");
