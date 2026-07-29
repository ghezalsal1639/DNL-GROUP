const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const displayRateFunc = `
  const getDisplayRate = (rate: number | null | undefined, currency: Currency) => {
    if (rate === null || rate === undefined) return null;
    if (currency === Currency.TRY) return Math.round(rate * 100);
    return Math.round(rate * 10);
  };
`;

content = content.replace("  const toCentimes = (da: number): string => {", displayRateFunc + "\n  const toCentimes = (da: number): string => {");

content = content.replace(
  "{Math.round(p.customerRate).toLocaleString('en-US', { useGrouping: false })}",
  "{getDisplayRate(p.customerRate, p.currency)?.toLocaleString('en-US', { useGrouping: false })}"
);

fs.writeFileSync(file, content);
console.log("Fixed 4 digits display");
