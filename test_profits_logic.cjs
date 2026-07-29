const Currency = { EUR: 'EUR', USD: 'USD', TRY: 'TRY', DA: 'DA' };

function normalizeToPerUnit(rate, currency) {
  if (!rate || rate <= 0) return 0;
  if (currency === Currency.TRY) {
    if (rate > 100) return rate / 100;
    return rate;
  }
  if (rate > 10000) return rate / 100; 
  if (rate > 1000) return rate / 10;   
  return rate; 
}

// simulate a lot of 100 EUR bought at 22000 (220/EUR)
const amount = 100;
const lotRate = 220; // from normalizeToPerUnit

// simulate selling 100 EUR to customer at 22500 (225/EUR)
const customerRateRaw = 22500;
const customerRate = normalizeToPerUnit(customerRateRaw, Currency.EUR); // 225

let remainingToConsume = amount;
let consumedCostDA = 0;

// from queue
let toTake = remainingToConsume;
consumedCostDA += toTake * lotRate; // 100 * 220 = 22000 DA
remainingToConsume -= toTake;

const standardCostRate = amount > 0 ? (consumedCostDA / amount) : 0; // 220

const profit = (customerRate - standardCostRate) * amount; // (225 - 220) * 100 = 500 DA

console.log('Cost DA:', consumedCostDA, 'Standard Rate:', standardCostRate, 'Profit:', profit);
