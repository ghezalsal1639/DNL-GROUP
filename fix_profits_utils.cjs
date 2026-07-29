const fs = require('fs');
let content = fs.readFileSync('src/profitsUtils.ts', 'utf8');

const oldFunc = `export const normalizeToPerUnit = (rate: number, currency: Currency) => {
  if (rate <= 0) return 0;
  if (currency === Currency.TRY) {
    if (rate > 100) return rate / 100;
    return rate;
  }
  if (rate > 10000) return rate / 100;
  if (rate > 1000) return rate / 10;
  return rate;
};`;

const newFunc = `export const normalizeToPerUnit = (rate: number, currency: Currency) => {
  return rate;
};`;

content = content.replace(oldFunc, newFunc);
fs.writeFileSync('src/profitsUtils.ts', content);
