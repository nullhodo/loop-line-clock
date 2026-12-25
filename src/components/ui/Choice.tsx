interface ChoiceProps<Value extends string> {
  options: { value: Value; label: string; tooltip?: string }[];
  selected: Value;
  isDisabled?: boolean;
  /** 折り返すときの列の数。省くと1行に並べる */
  columns?: number;
  onSelect: (value: Value) => void;
}

/** 1つだけ選べる、横並びの切り替え */
export function Choice<Value extends string>({
  options,
  selected,
  isDisabled,
  columns = options.length,
  onSelect,
}: ChoiceProps<Value>) {
  return (
    <div
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {options.map(({ value, label, tooltip }) => (
        <button
          type="button"
          key={value}
          title={tooltip ?? `${label}を表示します`}
          aria-pressed={selected === value}
          disabled={isDisabled}
          onClick={() => onSelect(value)}
          className={`py-1.5 rounded border text-[11px] font-medium cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${
            selected === value
              ? "bg-gray-900 border-gray-900 text-white"
              : "bg-white/70 hover:bg-white/95 border-gray-300/80 text-gray-800"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
