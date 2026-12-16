import { useId } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

type MemorialLobbyVideoOptionProps<T extends string> = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
  showLanguages: boolean;
  languageLabel: string;
  language: T;
  languages: {
    value: T;
    label: string;
  }[];
  onLanguageChange: (language: T) => void;
};

export function MemorialLobbyVideoOption<T extends string>({
  label,
  checked,
  onCheckedChange,
  disabled,
  showLanguages,
  languageLabel,
  language,
  languages,
  onLanguageChange,
}: MemorialLobbyVideoOptionProps<T>) {
  const id = useId();

  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
      />

      <Label htmlFor={id}>{label}</Label>

      {showLanguages && (
        <Select
          value={language}
          onValueChange={(value) => onLanguageChange(value as T)}
          disabled={disabled || !checked || languages.length < 2}
        >
          <SelectTrigger className="ml-auto w-36" aria-label={languageLabel}>
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            {languages.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
