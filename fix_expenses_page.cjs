const fs = require('fs');

const file = 'src/pages/ExpensesPage.tsx';
let page = fs.readFileSync(file, 'utf8');

page = page.replace(
  "treasuryTransactions: TreasuryTransaction[];",
  "treasuryTransactions: TreasuryTransaction[];\n  treasuryBalances?: Record<string, { total: number; confirmed: number; expected: number }>;"
);

page = page.replace(
  "treasuryTransactions\n}: ExpensesPageProps) {",
  "treasuryTransactions,\n  treasuryBalances\n}: ExpensesPageProps) {"
);

page = page.replace(
  "const [currency, setCurrency] = useState<Currency>(Currency.DA);",
  "const [currency, setCurrency] = useState<Currency>(Currency.EUR);"
);

const validationOld = `    // Call parent handler
    onAddExpense(description, amount, currency, office, costDA);`;

const validationNew = `    // Validate Turkey office balance if foreign currency
    if (office === 'turkey' && currency !== Currency.DA && treasuryBalances) {
      const available = treasuryBalances[currency]?.total || 0;
      if (amount > available + 0.05) {
        setErrorMessage(\`رصيد صندوق \${currency} في تركيا غير كافٍ. المتوفر: \${available.toLocaleString()} \${currency}\`);
        return;
      }
    }

    // Call parent handler
    onAddExpense(description, amount, currency, office, costDA);`;

page = page.replace(validationOld, validationNew);

fs.writeFileSync(file, page);
