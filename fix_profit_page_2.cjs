const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace("const profitPerUnit = (event.customerRate / 100) - (standardCostRate / 100);", "const profitPerUnit = (event.customerRate) - (standardCostRate);");
content = content.replace("const customerValueDA = valInBillCurr * (event.customerRate / 100);", "const customerValueDA = valInBillCurr * event.customerRate;");

fs.writeFileSync(file, content);
console.log("Fixed more / 100 bugs");
