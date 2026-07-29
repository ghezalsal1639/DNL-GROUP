const fs = require('fs');

const routerFile = 'src/components/layout/AppRouter.tsx';
let router = fs.readFileSync(routerFile, 'utf8');

router = router.replace(
  "treasuryTransactions={treasuryTransactions}",
  "treasuryTransactions={treasuryTransactions}\n                    treasuryBalances={appState.treasuryBalances}"
);

fs.writeFileSync(routerFile, router);
