import { IconSearch } from "@/components/ui/icons";

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  id?: string;
};

/** Champ de recherche avec libellé masqué visuellement mais lu par les lecteurs d'écran. */
export function SearchInput({ value, onChange, placeholder, label, id }: SearchInputProps) {
  return (
    <div className="search-input">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        className="search-input__field"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <IconSearch className="search-input__icon" />
    </div>
  );
}
