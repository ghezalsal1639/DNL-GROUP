function normalizeToPerUnit(rate, currency) {
  if (!rate || rate <= 0) return 0;
  if (currency === 'try') {
    if (rate > 100) return rate / 100;
    return rate;
  }
  if (rate > 10000) return rate / 100; // 22500 -> 225
  if (rate > 1000) return rate / 10;   // 2250 -> 225
  return rate; // 225 -> 225
}

console.log('EUR 225:', normalizeToPerUnit(225, 'eur'));
console.log('EUR 2250:', normalizeToPerUnit(2250, 'eur'));
console.log('EUR 22500:', normalizeToPerUnit(22500, 'eur'));
console.log('TRY 6.5:', normalizeToPerUnit(6.5, 'try'));
console.log('TRY 650:', normalizeToPerUnit(650, 'try'));

