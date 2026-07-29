const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "import { formatCentimes, formatDA } from '../financialUtils';",
  "import { formatCentimes, formatDA, calculateCurrencyProfits, calculateSaisieProfits } from '../financialUtils';"
);

content = content.replace(
  "  let totalCurrencyProfit = 0;\n  let totalSaisieProfit = 0;\n",
  ""
);

content = content.replace(
  "      totalCurrencyProfit += (t.currencyProfit || 0);\n      totalSaisieProfit += (t.saisieProfit || 0);\n",
  ""
);

const summaryEnd = content.indexOf('  // Overwrite Turkey balances');

const insertCalc = `
  let currencyProfitsCalc = { confirmed: 0, expected: 0, total: 0 };
  let saisieProfitsCalc = { confirmed: 0, expected: 0, total: 0 };
  
  if (isAlgeria) {
    currencyProfitsCalc = calculateCurrencyProfits(transactions, transfers || [], exchanges || [], goods || []);
    saisieProfitsCalc = calculateSaisieProfits(passagerShipments || [], goods || [], transactions);
  }
`;

content = content.substring(0, summaryEnd) + insertCalc + '\n' + content.substring(summaryEnd);

// Now change the display values
content = content.replace(
  "{formatCentimes(totalCurrencyProfit)}",
  "{formatCentimes(currencyProfitsCalc.confirmed)}"
);

content = content.replace(
  "{formatCentimes(totalSaisieProfit)}",
  "{formatCentimes(saisieProfitsCalc.confirmed)}"
);

fs.writeFileSync(file, content);
console.log("Updated TreasuryPage logic");
