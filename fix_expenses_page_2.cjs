const fs = require('fs');

const file = 'src/pages/ExpensesPage.tsx';
let page = fs.readFileSync(file, 'utf8');

const oldSubmit = `    const parsedAmount = parseFloat(amountInput);
    if (!description.trim()) {
      setErrorMessage('يرجى إدخال بيان أو وصف للمصروف.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }

    const costDA = office === 'turkey' && currency !== Currency.DA ? calculateFifoCostDA(parsedAmount, currency) : undefined;

    onAddExpense(description.trim(), parsedAmount, currency, office, costDA);`;

const newSubmit = `    const parsedAmount = parseFloat(amountInput);
    if (!description.trim()) {
      setErrorMessage('يرجى إدخال بيان أو وصف للمصروف.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }

    // Validate Turkey office balance if foreign currency
    if (office === 'turkey' && currency !== Currency.DA && treasuryBalances) {
      const available = treasuryBalances[currency]?.total || 0;
      if (parsedAmount > available + 0.05) {
        setErrorMessage(\`رصيد صندوق \${currency} في تركيا غير كافٍ. المتوفر: \${available.toLocaleString()} \${currency}\`);
        return;
      }
    }

    const costDA = office === 'turkey' && currency !== Currency.DA && currency !== Currency.TRY ? calculateFifoCostDA(parsedAmount, currency) : undefined;

    onAddExpense(description.trim(), parsedAmount, currency, office, costDA);`;

page = page.replace(oldSubmit, newSubmit);

fs.writeFileSync(file, page);

console.log("Done");
