const fs = require('fs');
let content = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

const oldFunc = `  const normalizeToStandardRaw = (rate: number | undefined | null, currency: Currency): number | null => {
    if (rate === null || rate === undefined) return null;
    if (rate === 0) return null;
    if (currency === Currency.TRY) return rate;
    if (rate > 10000) return rate / 100;
    if (rate > 100) return rate / 10;
    return rate;
  };`;

const newFunc = `  const normalizeToStandardRaw = (rate: number | undefined | null, currency: Currency): number | null => {
    if (rate === null || rate === undefined || rate <= 0) return null;
    if (currency === Currency.TRY) {
      if (rate > 100) return rate / 100;
      return rate;
    }
    if (rate > 10000) return rate / 100;
    if (rate > 1000) return rate / 10;
    return rate;
  };`;

content = content.replace(oldFunc, newFunc);
fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', content);
