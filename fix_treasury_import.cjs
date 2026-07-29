const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "import { formatCentimes } from '../financialUtils';",
  "import { formatCentimes } from '../financialUtils';\nimport { calculateCurrencyProfitsStats, calculateSaisieProfitsStats } from '../profitsUtils';"
);

fs.writeFileSync(file, content);
console.log("Fixed treasury imports");
