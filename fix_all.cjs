const fs = require('fs');

let page = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

// 1. In good-refund-inflow:
page = page.replace(
  "const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate), 0);\n          standardCostRate = (totalDA / totalRemaining);",
  "const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate) / 100, 0);\n          standardCostRate = (totalDA * 100) / totalRemaining;"
);

// 2. Fallback rate
page = page.replace(
  "standardCostRate = curr === Currency.EUR ? 220 : curr === Currency.USD ? 210 : curr === Currency.TRY ? 6.3 : 1;",
  "standardCostRate = curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;"
);

// 3. direct exchange outflow
page = page.replace(
  "const standardSaleRate = saleRateSingle;",
  "const standardSaleRate = saleRateSingle * 100;"
);

// 4. direct exchange inflow
page = page.replace(
  "const saleRateSingle = matchingExpense.amount / tx.amount;\n        const standardRate = tx.currency === Currency.TRY ? saleRateSingle * 100 : saleRateSingle * 10;",
  "const standardRate = (matchingExpense.amount * 100) / tx.amount;"
);

// 5. the while loop
page = page.replace(
  "consumedCostDA += toTake * lot.rate;",
  "consumedCostDA += (toTake * lot.rate) / 100;"
);

page = page.replace(
  "const fallbackRate = curr === Currency.EUR ? 220 : curr === Currency.USD ? 210 : curr === Currency.TRY ? 6.3 : 1;\n        consumedCostDA += remainingToConsume * fallbackRate;",
  "const fallbackRate = curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;\n        consumedCostDA += (remainingToConsume * fallbackRate) / 100;"
);

// 6. standard cost rate
page = page.replace(
  "const standardCostRate = (consumedCostDA / event.amount);",
  "const standardCostRate = event.amount > 0 ? (consumedCostDA * 100 / event.amount) : 0;"
);

// 7. Profits
page = page.replace(
  "const profitPerUnit = (event.customerRate) - (standardCostRate);\n            profit = event.amount * profitPerUnit;",
  "const customerValueDA = (event.amount * event.customerRate) / 100;\n            profit = customerValueDA - consumedCostDA;"
);

page = page.replace(
  "const customerValueDA = valInBillCurr * event.customerRate;\n            const ourValueDA = event.amount * standardCostRate;\n            profit = ourValueDA - customerValueDA;",
  "const customerValueDA = (valInBillCurr * event.customerRate) / 100;\n            profit = consumedCostDA - customerValueDA;"
);

page = page.replace(
  "const valInBillCurr = event.amount / storeRate;\n            const customerValueDA = valInBillCurr * event.customerRate;\n            profit = customerValueDA - consumedCostDA;",
  "const valInBillCurr = event.amount / storeRate;\n            const customerValueDA = (valInBillCurr * event.customerRate) / 100;\n            profit = customerValueDA - consumedCostDA;"
);

page = page.replace(
  "profit = (event.customerRate - standardCostRate) * event.amount;",
  "profit = ((event.amount * event.customerRate) / 100) - consumedCostDA;"
);

// 8. toCentimes format
page = page.replace(
  "const toCentimes = (da: number): string => {",
  "const toCentimes = (da: number): string => {\n    if (!da) return '0.000';"
);

// 9. p.amount * p.customerRate in table
page = page.replace(
  "{toCentimes(p.amount * p.customerRate)}",
  "{toCentimes((p.amount * p.customerRate) / 100)}"
);

// 10. p.amount * p.costRate in table
page = page.replace(
  "{toCentimes(p.amount * p.costRate)}",
  "{toCentimes((p.amount * p.costRate) / 100)}"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', page);

// --- profitsUtils.ts ---

let utils = fs.readFileSync('src/profitsUtils.ts', 'utf8');

utils = utils.replace(
  "standardRate = matchingExpense.amount / tx.amount;",
  "standardRate = (matchingExpense.amount * 100) / tx.amount;"
);

utils = utils.replace(
  "consumedCostDA += toTake * lot.rate;",
  "consumedCostDA += (toTake * lot.rate) / 100;"
);

utils = utils.replace(
  "const fallbackRate = curr === Currency.EUR ? 245 : curr === Currency.USD ? 225 : curr === Currency.TRY ? 7 : 1;\n        consumedCostDA += remainingToConsume * fallbackRate;",
  "const fallbackRate = curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;\n        consumedCostDA += (remainingToConsume * fallbackRate) / 100;"
);

utils = utils.replace(
  "const standardCostRate = event.amount > 0 ? (consumedCostDA / event.amount) : 0;",
  "const standardCostRate = event.amount > 0 ? (consumedCostDA * 100 / event.amount) : 0;"
);

utils = utils.replace(
  "profit = (event.customerRate - standardCostRate) * event.amount;",
  "profit = ((event.amount * event.customerRate) / 100) - consumedCostDA;"
);

utils = utils.replace(
  "const valInBillCurr = event.amount / (event.payload.storeRate || 1);\n           const customerValueDA = valInBillCurr * event.customerRate;",
  "const valInBillCurr = event.amount / (event.payload.storeRate || 1);\n           const customerValueDA = (valInBillCurr * event.customerRate) / 100;"
);

fs.writeFileSync('src/profitsUtils.ts', utils);

console.log("Done");
