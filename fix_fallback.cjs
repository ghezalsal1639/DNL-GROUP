const fs = require('fs');
let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');
page = page.replace(
  "const fallbackRate = curr === Currency.EUR ? 220 : curr === Currency.USD ? 210 : curr === Currency.TRY ? 6.3 : 1;\n          consumedCostDA += remainingToConsume * fallbackRate;",
  "const fallbackRate = curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;\n          consumedCostDA += (remainingToConsume * fallbackRate) / 100;"
);
fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);
