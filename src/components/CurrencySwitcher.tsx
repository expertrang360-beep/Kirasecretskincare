import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { SupportedCurrency } from '../types/commerce';

interface CurrencySwitcherProps {
  variant?: 'compact' | 'segmented' | 'menu';
  className?: string;
}

const CURRENCIES: Array<{
  code: SupportedCurrency;
  symbol: string;
  label: string;
  flag: string;
  fullName: string;
}> = [
  { code: 'NGN', symbol: '₦', label: 'NGN', flag: '🇳🇬', fullName: 'Nigerian Naira (₦)' },
  { code: 'USD', symbol: '$', label: 'USD', flag: '🇺🇸', fullName: 'US Dollar ($)' },
  { code: 'GBP', symbol: '£', label: 'GBP', flag: '🇬🇧', fullName: 'British Pound (£)' },
];

export function CurrencySwitcher({ variant = 'compact', className = '' }: CurrencySwitcherProps) {
  const { currency, setCurrency, showToast } = useStore();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeCurrency = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (code: SupportedCurrency) => {
    if (code !== currency) {
      setCurrency(code);
      const chosen = CURRENCIES.find((c) => c.code === code);
      showToast(`Currency updated to ${chosen?.fullName || code}`);
    }
    setOpen(false);
  };

  // Segmented inline mode for mobile drawer or footer
  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Select currency"
        className={`inline-flex items-center p-1 bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-lg ${className}`}
      >
        {CURRENCIES.map((c) => {
          const selected = c.code === currency;
          return (
            <button
              key={c.code}
              type="button"
              onClick={() => handleSelect(c.code)}
              aria-pressed={selected}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                selected
                  ? 'bg-white dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9] shadow-xs'
                  : 'text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
              }`}
            >
              <span>{c.flag}</span>
              <span>{c.label}</span>
              <span className="text-[11px] opacity-75">({c.symbol})</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Compact dropdown trigger for navbar header
  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${activeCurrency.fullName}. Click to change currency.`}
        className="h-10 px-2.5 flex items-center gap-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors border border-transparent hover:border-[#E6DFD5] dark:hover:border-[#302923]"
      >
        <span className="text-sm leading-none" aria-hidden="true">
          {activeCurrency.flag}
        </span>
        <span className="font-semibold tracking-wide">{activeCurrency.label}</span>
        <span className="text-[11px] text-[#57534E] dark:text-[#B5ABA0]">({activeCurrency.symbol})</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#57534E] dark:text-[#B5ABA0] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Currency options"
          className="absolute right-0 mt-1 w-44 z-50 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg shadow-lg py-1 text-xs focus:outline-none"
        >
          <div className="px-3 py-1.5 border-b border-[#E6DFD5] dark:border-[#302923] text-[10px] uppercase tracking-wider text-[#7C5C3E] dark:text-[#C8A47E] font-medium">
            Select Currency
          </div>
          {CURRENCIES.map((c) => {
            const isSelected = c.code === currency;
            return (
              <button
                key={c.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(c.code)}
                className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-[#FAF8F5] dark:bg-[#241F1B] text-[#1C1917] dark:text-[#F3EFE9] font-medium'
                    : 'text-[#57534E] dark:text-[#B5ABA0] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm leading-none">{c.flag}</span>
                  <span>{c.fullName}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#7C5C3E] dark:text-[#C8A47E]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
