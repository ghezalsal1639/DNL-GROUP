const fs = require('fs');

const file1 = 'src/pages/CurrencyProfitPage.tsx';
let page = fs.readFileSync(file1, 'utf8');

// Replace H. Turkey Expenses (Outflow)
const oldH = `    // H. Turkey Expenses (Outflow)
    (transactions || []).filter(tx => 
      tx.type === 'expense' && 
      tx.currency !== Currency.DA &&
      tx.category !== TreasuryCategory.CurrencyExchange &&
      (
        !tx.customerCode || 
        tx.category === TreasuryCategory.MerchantPayment || 
        tx.category === TreasuryCategory.DispatchPayment || 
        tx.category === 'مصاريف' || 
        tx.category === 'أخرى'
      )
    ).forEach(tx => {`;

const newH = `    // H. Turkey Expenses (Outflow)
    (transactions || []).filter(tx => 
      tx.category === 'مصاريف' && 
      tx.currency !== Currency.DA &&
      tx.type === 'expense'
    ).forEach(tx => {`;

page = page.replace(oldH, newH);

// Include the other expenses in customer-deduct or generic outflow?
// Currently customer-deduct excludes them:
const oldF = `    // F. Customer deductions from balance
    (transactions || []).filter(tx => 
      tx.customerCode && 
      tx.type === 'expense' && 
      tx.currency !== Currency.DA &&
      !tx.relatedGoodId &&
      tx.category !== 'خصم رصيد (مشتريات)' &&
      tx.category !== TreasuryCategory.MerchantPayment &&
      tx.category !== 'رصيد حوالة'
    ).forEach(tx => {`;

const newF = `    // F. Customer deductions & Other Expenses
    (transactions || []).filter(tx => 
      tx.type === 'expense' && 
      tx.currency !== Currency.DA &&
      !tx.relatedGoodId &&
      tx.category !== 'خصم رصيد (مشتريات)' &&
      tx.category !== 'مصاريف' &&
      tx.category !== TreasuryCategory.CurrencyExchange
    ).forEach(tx => {`;

page = page.replace(oldF, newF);

// Fix the getCustomerRateInfoAt fallback if customerCode is missing
const oldRateInfo = `      const rateInfo = tx.exchangeRate ? { rate: tx.exchangeRate, isConfirmed: true } : getCustomerRateInfoAt(tx.customerCode!, tx.currency, tx.createdAt);`;
const newRateInfo = `      const rateInfo = tx.exchangeRate ? { rate: tx.exchangeRate, isConfirmed: true } : (tx.customerCode ? getCustomerRateInfoAt(tx.customerCode, tx.currency, tx.createdAt) : null);`;
page = page.replace(oldRateInfo, newRateInfo);

fs.writeFileSync(file1, page);


const file2 = 'src/profitsUtils.ts';
let utils = fs.readFileSync(file2, 'utf8');

const oldUtilsH = `  (transactions || []).filter(tx => tx.type === 'expense' && tx.currency !== Currency.DA && tx.category !== 'صرف عملة' && (!tx.customerCode || tx.category === 'تسليم للتجار' || tx.category === 'حق الشحن' || tx.category === 'مصاريف' || tx.category === 'أخرى')).forEach(tx => {`;

const newUtilsH = `  (transactions || []).filter(tx => tx.category === 'مصاريف' && tx.currency !== Currency.DA && tx.type === 'expense').forEach(tx => {`;

utils = utils.replace(oldUtilsH, newUtilsH);

const oldUtilsF = `  (transactions || []).filter(tx => tx.type === 'expense' && tx.currency !== Currency.DA && tx.customerCode && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'دفع تاجر' && tx.category !== 'رصيد حوالة').forEach(tx => {
    const rateInfo = tx.exchangeRate ? { rate: normalizeToPerUnit(tx.exchangeRate, tx.currency), isConfirmed: true } : getCustomerRateInfoAt(tx.customerCode!, tx.currency, tx.createdAt, transfers, transactions);`;

const newUtilsF = `  (transactions || []).filter(tx => tx.type === 'expense' && tx.currency !== Currency.DA && tx.category !== 'مصاريف' && tx.category !== 'صرف عملة' && tx.category !== 'خصم رصيد (مشتريات)').forEach(tx => {
    const rateInfo = tx.exchangeRate ? { rate: normalizeToPerUnit(tx.exchangeRate, tx.currency), isConfirmed: true } : (tx.customerCode ? getCustomerRateInfoAt(tx.customerCode, tx.currency, tx.createdAt, transfers, transactions) : null);`;

utils = utils.replace(oldUtilsF, newUtilsF);

fs.writeFileSync(file2, utils);

console.log("Done");
