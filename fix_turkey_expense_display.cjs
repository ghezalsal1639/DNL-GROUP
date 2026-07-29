const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace the turkey-expense block
const oldBlock = `
        } else if (event.category === 'turkey-expense') {
          const { tx } = event.payload;
          profit = 0;
          details = \`مصروف تركيا: \${tx.note}\`;
          typeLabel = 'مصروف تركيا';
        }
`;

const newBlock = `
        } else if (event.category === 'turkey-expense') {
          const { tx } = event.payload;
          profit = 0;
          details = \`مصروف تركيا: \${tx.note}\`;
          typeLabel = 'مصروف تركيا';
          displayCustomerRate = standardCostRate;
        }
`;

content = content.replace(oldBlock.trim(), newBlock.trim());

fs.writeFileSync(file, content);
console.log("Fixed Turkey Expense display");
