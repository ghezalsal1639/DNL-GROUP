const fs = require('fs');

const file1 = 'src/pages/CurrencyProfitPage.tsx';
let page = fs.readFileSync(file1, 'utf8');
page = page.replace(
  "tx.category === 'مصاريف' && \n      tx.currency !== Currency.DA &&\n      tx.type === 'expense'",
  "tx.category === 'مصاريف' && \n      tx.currency !== Currency.DA &&\n      tx.currency !== Currency.TRY &&\n      tx.type === 'expense'"
);
fs.writeFileSync(file1, page);

const file2 = 'src/profitsUtils.ts';
let utils = fs.readFileSync(file2, 'utf8');
utils = utils.replace(
  "tx.category === 'مصاريف' && tx.currency !== Currency.DA && tx.type === 'expense'",
  "tx.category === 'مصاريف' && tx.currency !== Currency.DA && tx.currency !== Currency.TRY && tx.type === 'expense'"
);
fs.writeFileSync(file2, utils);

console.log("Done");
