import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type ChoiceToggleProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly {
    value: Value;
    label: string;
  }[];
  onChange: (value: Value) => void;
};

export function ChoiceToggle<Value extends string>({
  label,
  value,
  options,
  onChange,
}: ChoiceToggleProps<Value>) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={value}
      aria-label={label}
      onValueChange={(next) => {
        if (next) {
          onChange(next as Value);
        }
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
