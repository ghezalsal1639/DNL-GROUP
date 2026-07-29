import { Currency, Amount } from '../types';

interface AmountDisplayProps {
  amounts: Amount[];
  className?: string;
}

export default function AmountDisplay({ amounts = [], className = '' }: AmountDisplayProps) {
  const currencySymbols = {
    [Currency.USD]: '$',
    [Currency.EUR]: '€',
    [Currency.TRY]: '₺',
    [Currency.DA]: 'DA'
  };

  const currencyStyles = {
    [Currency.USD]: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    [Currency.EUR]: 'text-blue-600 bg-blue-50 border-blue-100',
    [Currency.TRY]: 'text-violet-600 bg-violet-50 border-violet-100',
    [Currency.DA]: 'text-neutral-600 bg-neutral-50 border-neutral-100'
  };

  if (!amounts || amounts.length === 0) return <span className="text-neutral-400">-</span>;

  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {amounts.map((a, i) => {
        if (!a || typeof a.value !== 'number') return null;
        const isNegative = a.value < -0.01;
        const style = isNegative 
          ? 'bg-red-100 text-red-700 border-red-200 animate-pulse' 
          : (currencyStyles[a.currency as keyof typeof currencyStyles] || 'bg-neutral-50 text-neutral-600 border-neutral-100');
          
        const isDA = a.currency === Currency.DA;
          
        return (
          <span 
            key={i} 
            className={`px-2 py-0.5 rounded-md text-xs font-mono font-black border transition-all ${style}`}
          >
            {Number(a.value).toFixed(isDA ? 3 : 2)} {currencySymbols[a.currency as keyof typeof currencySymbols] || a.currency}
          </span>
        );
      })}
    </div>
  );
}
