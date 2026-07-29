const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const statsIndex = content.indexOf('const stats = useMemo(() => {');
const statsEnd = content.indexOf('const eurProfit = stats.byCurrency[Currency.EUR] || 0;');

const newStats = `const stats = useMemo(() => {
    return currencyProfits.reduce((acc, curr) => {
      acc.total += curr.profit;
      
      if (curr.isConfirmed) {
        acc.confirmed += curr.profit;
        if (!acc.confirmedByCurrency[curr.currency]) acc.confirmedByCurrency[curr.currency] = 0;
        acc.confirmedByCurrency[curr.currency] += curr.profit;
      } else {
        acc.expected += curr.profit;
        if (!acc.expectedByCurrency[curr.currency]) acc.expectedByCurrency[curr.currency] = 0;
        acc.expectedByCurrency[curr.currency] += curr.profit;
      }

      if (!acc.byCurrency[curr.currency]) acc.byCurrency[curr.currency] = 0;
      acc.byCurrency[curr.currency] += curr.profit;
      return acc;
    }, { 
      total: 0, 
      confirmed: 0,
      expected: 0,
      byCurrency: {} as Record<string, number>,
      confirmedByCurrency: {} as Record<string, number>,
      expectedByCurrency: {} as Record<string, number>
    });
  }, [currencyProfits]);

  `;

content = content.substring(0, statsIndex) + newStats + content.substring(statsEnd);
fs.writeFileSync(file, content);
console.log("Updated stats calculation");
