const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

page = page.replace(
  "isConfirmed: true,\n          isConfirmed: true,",
  "isConfirmed: true,"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
