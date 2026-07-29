const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

// Fix normalizeToStandardRaw to return per unit (like 245 instead of 2450)
// Or wait, if I just replace it with normalizeToPerUnit logic!
const normFunc = `
  const normalizeToStandardRaw = (rate: number | undefined | null, currency: Currency): number | null => {
    if (rate === null || rate === undefined) return null;
    if (rate === 0) return null;
    if (currency === Currency.TRY) return rate;
    if (rate > 10000) return rate / 100;
    if (rate > 100) return rate / 10;
    return rate;
  };
`;
// Wait! If EUR is 24500, rate / 100 = 245.
// If EUR is 2450, rate / 10 = 245.
// If EUR is 245, return 245.
content = content.replace(/const normalizeToStandardRaw =[\s\S]*?return rate \* 10;\n  };/g, normFunc.trim());

// Now fix the (lot.rate / 100) bug in CurrencyProfitPage.tsx
content = content.replace("consumedCostDA += toTake * (lot.rate / 100);", "consumedCostDA += toTake * lot.rate;");
content = content.replace("consumedCostDA += remainingToConsume * (fallbackRate / 100);", "consumedCostDA += remainingToConsume * fallbackRate;");
content = content.replace("const standardCostRate = (consumedCostDA / event.amount) * 100;", "const standardCostRate = (consumedCostDA / event.amount);");

content = content.replace("profit = ((event.customerRate / 100) - (standardCostRate / 100)) * event.amount;", "profit = (event.customerRate - standardCostRate) * event.amount;");

content = content.replace("profit = ((event.customerRate / 100) - (standardCostRate / 100)) * event.amount;", "profit = (event.customerRate - standardCostRate) * event.amount;");
content = content.replace("profit = ((event.customerRate / 100) - (standardCostRate / 100)) * event.amount;", "profit = (event.customerRate - standardCostRate) * event.amount;");

content = content.replace("const customerValueDA = valInBillCurr * (event.customerRate / 100);", "const customerValueDA = valInBillCurr * event.customerRate;");

content = content.replace(/const fallbackRate = curr === Currency\.EUR \? 22000 : curr === Currency\.USD \? 21000 : curr === Currency\.TRY \? 630 : 100;/g, "const fallbackRate = curr === Currency.EUR ? 220 : curr === Currency.USD ? 210 : curr === Currency.TRY ? 6.3 : 1;");

content = content.replace("tx.category === 'مصروف تركيا' &&", "tx.category === 'مصاريف' &&");

fs.writeFileSync(file, content);
console.log("Fixed CurrencyProfitPage logic");
