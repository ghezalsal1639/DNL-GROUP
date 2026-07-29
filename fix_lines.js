const fs = require('fs');
let lines = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8').split('\n');

lines.splice(216, 2); // Remove lines 216 and 217 (0-indexed 216 means line 217 in 1-indexed, wait, the array is 0-indexed!)
// Let's print out lines 214-220 to be sure!
for(let i=213; i<223; i++) {
  console.log(`${i+1}: ${lines[i]}`);
}
