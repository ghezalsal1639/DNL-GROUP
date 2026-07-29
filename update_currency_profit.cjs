const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Change getCustomerRateAt to getCustomerRateInfoAt
content = content.replace(
  'const getCustomerRateAt = (customerCode: string, currency: Currency, timestamp: number): number | null => {',
  'const getCustomerRateInfoAt = (customerCode: string, currency: Currency, timestamp: number): { rate: number, isConfirmed: boolean } | null => {'
);
content = content.replace(
  'return relevantTransfer.exchangeRate;',
  'return { rate: relevantTransfer.exchangeRate, isConfirmed: (relevantTransfer.receivedDA || 0) >= (relevantTransfer.requiredDA || 0) };'
);
content = content.replace(
  'return relevantTx.exchangeRate;',
  'return { rate: relevantTx.exchangeRate, isConfirmed: true };'
);

// 2. Change getCustomerRateForGood to use the new info
content = content.replace(
  'const getCustomerRateForGood = (good: Good): number | null => {',
  'const getCustomerRateInfoForGood = (good: Good): { rate: number, isConfirmed: boolean } | null => {'
);
content = content.replace(
  'return getCustomerRateAt(good.customerCode, targetCurrency, good.createdAt);',
  'return getCustomerRateInfoAt(good.customerCode, targetCurrency, good.createdAt);'
);

// 3. Update occurrences of getCustomerRateForGood
content = content.replace(
  /const rawCustomerRate = getCustomerRateForGood\(good\);/g,
  'const rateInfo = getCustomerRateInfoForGood(good);\n      const rawCustomerRate = rateInfo ? rateInfo.rate : null;\n      const isConfirmed = rateInfo ? rateInfo.isConfirmed : false;'
);

content = content.replace(
  /payload: \{ good \}/g,
  'payload: { good },\n        isConfirmed'
);

content = content.replace(
  /payload: \{ good, storeRate, billCurrency \}/g,
  'payload: { good, storeRate, billCurrency },\n          isConfirmed'
);

// 4. Update customer-deduct
content = content.replace(
  /const rawCustomerRate = tx.exchangeRate \|\| getCustomerRateAt\(tx.customerCode!, tx.currency, tx.createdAt\);/g,
  `const rateInfo = tx.exchangeRate ? { rate: tx.exchangeRate, isConfirmed: true } : getCustomerRateInfoAt(tx.customerCode!, tx.currency, tx.createdAt);
      const rawCustomerRate = rateInfo ? rateInfo.rate : null;
      const isConfirmed = rateInfo ? rateInfo.isConfirmed : false;`
);

content = content.replace(
  /payload: \{\n          tx\n        \}/g,
  `payload: { tx },
        isConfirmed`
);

// 5. Update passager-sell
content = content.replace(
  /const standardCustomerRate = normalizeToStandardRaw\(ex.exchangeRate, ex.currency\);/g,
  `const standardCustomerRate = normalizeToStandardRaw(ex.exchangeRate, ex.currency);
      const isConfirmed = (ex.paidDA || 0) >= (ex.totalDA || 0);`
);

content = content.replace(
  /payload: \{ ex \}/g,
  `payload: { ex },
        isConfirmed`
);

// 6. Add isConfirmed to direct-exchange and turkey-expense (assume true)
content = content.replace(
  /payload: \{ matchingIncome \}/g,
  `payload: { matchingIncome },
        isConfirmed: true`
);

content = content.replace(
  /payload: \{ tx \}/g,
  `payload: { tx },
        isConfirmed: true`
);

// 7. Extract isConfirmed in profit loop
content = content.replace(
  /let pStoreRate: number \| undefined = undefined;/g,
  `let pStoreRate: number | undefined = undefined;
        let isConfirmed = event.isConfirmed !== undefined ? event.isConfirmed : false;`
);

// 8. Add isConfirmed to profits.push
content = content.replace(
  /storeRate: pStoreRate/g,
  `storeRate: pStoreRate,
          isConfirmed: isConfirmed`
);

fs.writeFileSync(file, content);
console.log("Updated references");
