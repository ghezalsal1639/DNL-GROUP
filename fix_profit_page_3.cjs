const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace("toCentimes(p.amount * (p.customerRate / 100))", "toCentimes(p.amount * p.customerRate)");

fs.writeFileSync(file, content);
console.log("Fixed display bug");
