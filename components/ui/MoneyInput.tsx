'use client';

import { useState } from 'react';
import { fromMinorUnits, toMinorUnits } from '@/lib/onboarding/money';
import { Input, type InputProps } from './Input';

/**
 * Monto en la moneda del negocio. Se escribe en la unidad de siempre ("25", "12.50")
 * y entra y sale en la unidad menor, que es como se guarda.
 *
 * El texto se guarda aparte: rearmarlo desde el número en cada tecla se come lo que
 * todavía está a medio escribir ("12." camino a "12.50"). Es `text` y no `number`
 * para aceptar también la coma decimal.
 */
export function MoneyInput({
  amount,
  currency,
  onAmountChange,
  ...props
}: Omit<InputProps, 'type' | 'value' | 'onChange'> & {
  /** Unidad menor. */
  amount: number;
  currency: string;
  onAmountChange: (amount: number) => void;
}) {
  const [text, setText] = useState(() => fromMinorUnits(amount, currency));
  return (
    <Input
      type="text"
      inputMode="decimal"
      {...props}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onAmountChange(toMinorUnits(e.target.value, currency));
      }}
    />
  );
}
