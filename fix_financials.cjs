const fs = require('fs');
const file = 'src/financialUtils.ts';
let content = fs.readFileSync(file, 'utf8');

const marker = "export const normalizeToStandardRaw";
const markerIndex = content.indexOf(marker);

if (markerIndex !== -1) {
  // Find where my import was, it was added right before this marker.
  // Actually, I appended:
  // "\nimport { Currency, TreasuryTransaction, Transfer, PassagerExchange, Good, Passager, PassagerShipment, Customer } from './types';\n"
  const importMarker = "import { Currency, TreasuryTransaction, Transfer, PassagerExchange, Good, Passager, PassagerShipment, Customer } from './types';";
  const importIndex = content.indexOf(importMarker);
  
  if (importIndex !== -1) {
    content = content.substring(0, importIndex);
  } else {
    content = content.substring(0, markerIndex);
  }
  fs.writeFileSync(file, content);
  console.log("Reverted financialUtils");
}
