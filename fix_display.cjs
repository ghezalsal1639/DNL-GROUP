const fs = require('fs');
let content = fs.readFileSync('src/pages/CurrencyProfitPage.tsx', 'utf8');

content = content.replace(
  "{getDisplayRate(p.customerRate, p.currency)?.toLocaleString('en-US', { useGrouping: false })}",
  "{p.customerRate}"
);

fs.writeFileSync('src/pages/CurrencyProfitPage.tsx', content);
