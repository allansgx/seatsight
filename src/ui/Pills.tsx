interface PillsProps<T> {
  labelledBy: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
}

/** Small segmented choice (a radio group of pill buttons). */
export function Pills<T>({ labelledBy, options, value, label, onChange }: PillsProps<T>) {
  return (
    <div className="pills" role="radiogroup" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          role="radio"
          aria-checked={value === option}
          className={`pills__btn${value === option ? ' is-active' : ''}`}
          onClick={() => onChange(option)}
        >
          {label(option)}
        </button>
      ))}
    </div>
  );
}
