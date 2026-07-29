const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

page = page.replace(
  "customerRate: standardSaleRate,\n        payload: {\n          ex\n        }",
  "customerRate: standardSaleRate,\n        isConfirmed: (ex.paidDA || 0) >= (ex.totalDA || 0),\n        payload: {\n          ex\n        }"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
