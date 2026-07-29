const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

page = page.replace(
  "customerRate: standardSaleRate,\n          payload: {\n            tx,\n            matchingIncome\n          }",
  "customerRate: standardSaleRate,\n          isConfirmed: true,\n          payload: {\n            tx,\n            matchingIncome\n          }"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
