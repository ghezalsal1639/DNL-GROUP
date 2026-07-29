const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

page = page.replace(
  "customerRate: standardCustomerRate,\n            payload: {\n              good,\n              billCurrency,",
  "customerRate: standardCustomerRate,\n            isConfirmed,\n            payload: {\n              good,\n              billCurrency,"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
