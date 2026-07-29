const fs = require('fs');
const file = 'src/profitsUtils.ts';
let content = fs.readFileSync(file, 'utf8');

// Find the section where we push rawEvents
// Add Turkey Expenses
const appendStr = `
  (transactions || []).filter(tx => tx.category === 'مصاريف' && tx.currency !== Currency.DA && tx.type === 'expense').forEach(tx => {
    rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'turkey-expense', currency: tx.currency, amount: tx.amount, customerRate: null, isConfirmed: true, payload: { tx } });
  });
`;

// Insert it right before `rawEvents.sort((a, b) => a.date - b.date);`
content = content.replace("  rawEvents.sort((a, b) => a.date - b.date);", appendStr + "\n  rawEvents.sort((a, b) => a.date - b.date);");

// Now update the processing loop for 'turkey-expense'
// Wait, the processing loop computes profit. If category is 'turkey-expense', profit is 0.
const profitStr = `
      if (event.category === 'turkey-expense') {
        profit = 0;
      } else if (event.category === 'passager-sell') {
`;
content = content.replace("      if (event.category === 'passager-sell') {", profitStr);

fs.writeFileSync(file, content);
console.log("Updated profitsUtils.ts");
