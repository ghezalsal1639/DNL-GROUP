const fs = require('fs');
const file = 'src/profitsUtils.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "if (tx.category === 'تعويض سيزي (تحصيل)' || tx.category === 'تحصيل سيزي (مسافر)')",
  "if (tx.category === 'تسديد دين سيزي مسافر' || tx.category === 'تحصيل سيزي (مسافر)')"
);

fs.writeFileSync(file, content);
console.log("Fixed Saisie Categories");
