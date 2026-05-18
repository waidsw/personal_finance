import { useState } from 'react';
import { monthKey } from '@shared/dates';

export function MonthPicker({
  value,
  onChange,
  today = new Date(),
}: {
  value: string; // YYYY-MM
  onChange: (mk: string) => void;
  today?: Date;
}): React.JSX.Element {
  const [yearShown, setYearShown] = useState(Number(value.slice(0, 4)));
  const todayMk = monthKey(today);
  return (
    <div className="popover">
      <div className="popover__arrow" />
      <div className="month-picker__header">
        <button
          type="button"
          className="month-picker__nav"
          onClick={() => setYearShown((y) => y - 1)}
        >
          ‹
        </button>
        <span className="month-picker__year">{yearShown}</span>
        <button
          type="button"
          className="month-picker__nav"
          onClick={() => setYearShown((y) => y + 1)}
        >
          ›
        </button>
      </div>
      <div className="month-picker__grid">
        {Array.from({ length: 12 }, (_, i) => {
          const mk = `${yearShown}-${String(i + 1).padStart(2, '0')}`;
          const disabled = mk > todayMk;
          const selected = mk === value;
          return (
            <button
              key={mk}
              type="button"
              disabled={disabled}
              className={`month-picker__cell${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
              onClick={() => {
                if (!disabled) onChange(mk);
              }}
            >
              {i + 1} 月
            </button>
          );
        })}
      </div>
    </div>
  );
}
