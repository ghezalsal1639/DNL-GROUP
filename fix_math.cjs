const fs = require('fs');
let content = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

content = content.replace(
  "const standardSaleRate = tx.currency === Currency.TRY ? saleRateSingle * 100 : saleRateSingle * 10;",
  "const standardSaleRate = saleRateSingle;"
);

content = content.replace(
  "const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate) / 100, 0);",
  "const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate), 0);"
);

content = content.replace(
  "standardCostRate = (totalDA / totalRemaining) * 100;",
  "standardCostRate = (totalDA / totalRemaining);"
);

content = content.replace(
  "standardCostRate = curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100;",
  "standardCostRate = curr === Currency.EUR ? 220 : curr === Currency.USD ? 210 : curr === Currency.TRY ? 6.3 : 1;"
);

content = content.replace(
  "const ourValueDA = event.amount * (standardCostRate / 100);",
  "const ourValueDA = event.amount * standardCostRate;"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', content);
