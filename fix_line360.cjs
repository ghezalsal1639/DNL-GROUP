const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

page = page.replace(
  "const customerValueDA = valInBillCurr * event.customerRate;\n          const ourValueDA = event.amount * standardCostRate;\n          profit = ourValueDA - customerValueDA;",
  "const customerValueDA = (valInBillCurr * event.customerRate) / 100;\n          const ourValueDA = (event.amount * standardCostRate) / 100;\n          profit = ourValueDA - customerValueDA;"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
