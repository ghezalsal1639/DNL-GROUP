const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "currencyProfitsCalc = { confirmed: totalCurrencyProfit, expected: globalCurr.expected, total: totalCurrencyProfit + globalCurr.expected };",
  "currencyProfitsCalc = { confirmed: globalCurr.confirmed, expected: globalCurr.expected, total: globalCurr.total };"
);

content = content.replace(
  "saisieProfitsCalc = { confirmed: totalSaisieProfit, expected: globalSaisie.expected, total: totalSaisieProfit + globalSaisie.expected };",
  "saisieProfitsCalc = { confirmed: globalSaisie.confirmed, expected: globalSaisie.expected, total: globalSaisie.total };"
);

fs.writeFileSync(file, content);
console.log("Fixed treasury page fetch logic");
