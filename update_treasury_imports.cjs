const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "import { formatCentimes, formatDA, calculateCurrencyProfits, calculateSaisieProfits } from '../financialUtils';",
  "import { formatCentimes, formatDA } from '../financialUtils';\nimport { calculateCurrencyProfitsStats, calculateSaisieProfitsStats } from '../profitsUtils';"
);

content = content.replace(
  "currencyProfitsCalc = calculateCurrencyProfits(transactions, transfers || [], exchanges || [], goods || []);",
  "currencyProfitsCalc = calculateCurrencyProfitsStats(transactions, transfers || [], exchanges || [], goods || []);"
);

content = content.replace(
  "saisieProfitsCalc = calculateSaisieProfits(passagerShipments || [], goods || [], transactions);",
  "saisieProfitsCalc = calculateSaisieProfitsStats(passagerShipments || [], goods || [], transactions);"
);

fs.writeFileSync(file, content);
console.log("Updated Treasury imports");
