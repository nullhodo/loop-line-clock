interface ChoiceProps<Value extends string> {
  options: { value: Value; label: string; tooltip?: string }[];
  selected: Value;
  isDisabled?: boolean;
  onSelect: (value: Value) => void;
}

/** 1つだけ選べる、横並びの切り替え */
export function Choice<Value extends string>({
  options,
  selected,
  isDisabled,
  onSelect,
}: ChoiceProps<Value>) {
  return (
    <div className="flex gap-1">
      {options.map(({ value, label, tooltip }) => (
        <button
          type="button"
          key={value}
          title={tooltip ?? `${label}を表示します`}
          aria-pressed={selected === value}
          disabled={isDisabled}
          onClick={() => onSelect(value)}
          className={`flex-1 py-1.5 rounded border text-[11px] font-medium cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${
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
