const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "  let totalCartonFee = 0;\n  let totalNet = 0;",
  "  let totalCartonFee = 0;\n  let totalNet = 0;\n  let totalCurrencyProfit = 0;\n  let totalSaisieProfit = 0;"
);

content = content.replace(
  "      totalProfit += (t.profit || 0);\n      totalCartonFee += (t.cartonFee || 0);\n      totalNet += (t.currency === Currency.DA ? t.amount : 0);\n    }",
  "      totalProfit += (t.profit || 0);\n      totalCartonFee += (t.cartonFee || 0);\n      totalNet += (t.currency === Currency.DA ? t.amount : 0);\n      totalCurrencyProfit += (t.currencyProfit || 0);\n      totalSaisieProfit += (t.saisieProfit || 0);\n    }"
);

// We need to change how the profits are assigned below the loop:
content = content.replace(
  "    currencyProfitsCalc = calculateCurrencyProfitsStats(transactions, transfers || [], exchanges || [], goods || []);\n    saisieProfitsCalc = calculateSaisieProfitsStats(passagerShipments || [], goods || [], transactions);\n  }",
  "    const globalCurr = calculateCurrencyProfitsStats(transactions, transfers || [], exchanges || [], goods || []);\n    const globalSaisie = calculateSaisieProfitsStats(passagerShipments || [], goods || [], transactions);\n    currencyProfitsCalc = { confirmed: totalCurrencyProfit, expected: globalCurr.expected, total: totalCurrencyProfit + globalCurr.expected };\n    saisieProfitsCalc = { confirmed: totalSaisieProfit, expected: globalSaisie.expected, total: totalSaisieProfit + globalSaisie.expected };\n  }"
);

fs.writeFileSync(file, content);
console.log("Restored confirmed profits");
