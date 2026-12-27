"use client";

import { useMemo } from "react";
import ReactSelect, {
  type FormatOptionLabelMeta,
  type GroupBase,
  type SingleValue,
  type StylesConfig,
} from "react-select";
import type { TimezoneGroup, TimezoneOption } from "./types";

export type TimezoneSelectOption = TimezoneOption & { value: string; searchLabel: string };

const TIMEZONE_GROUPS: TimezoneGroup[] = ["Americas", "Europe", "Middle East / Africa", "Asia-Pacific", "UTC"];

/** Lower case without accents, so "Sao Paulo" finds "São Paulo". */
function searchable(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const timezoneSelectStyles: StylesConfig<TimezoneSelectOption, false, GroupBase<TimezoneSelectOption>> = {
  control: (provided, state) => ({
    ...provided,
    minHeight: 40,
    border: `1px solid ${state.isFocused ? "var(--color-primary)" : "var(--color-border-default)"}`,
    borderRadius: "var(--radius-sm)",
    background: "var(--color-control-bg)",
    boxShadow: state.isFocused ? "var(--focus-ring)" : "var(--shadow-xs)",
    cursor: state.isDisabled ? "not-allowed" : "pointer",
  }),
  valueContainer: (provided) => ({ ...provided, padding: "1px 9px" }),
  input: (provided) => ({ ...provided, color: "var(--color-text-primary)" }),
  singleValue: (provided) => ({ ...provided, color: "var(--color-text-primary)", margin: 0 }),
  placeholder: (provided) => ({ ...provided, color: "var(--color-text-tertiary)" }),
  menu: (provided) => ({
    ...provided,
    zIndex: 80,
    overflow: "hidden",
    border: "1px solid var(--color-border-default)",
    borderRadius: "var(--radius-md)",
    background: "var(--color-surface-raised)",
    boxShadow: "var(--shadow-md)",
  }),
  menuList: (provided) => ({ ...provided, maxHeight: 300, padding: 8 }),
  group: (provided) => ({ ...provided, paddingBottom: 4, paddingTop: 4 }),
  groupHeading: (provided) => ({
    ...provided,
    marginBottom: 6,
    paddingInline: 8,
    color: "var(--color-text-tertiary)",
    fontFamily: "var(--font-mono)",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
  }),
  option: (provided, state) => ({
    ...provided,
    borderRadius: "var(--radius-sm)",
    backgroundColor: state.isSelected
      ? "var(--color-primary-soft)"
      : state.isFocused
        ? "var(--color-control-hover)"
        : "transparent",
    color: state.isSelected ? "var(--color-primary)" : "var(--color-text-primary)",
    cursor: "pointer",
    padding: "8px 10px",
  }),
  indicatorSeparator: (provided) => ({ ...provided, backgroundColor: "var(--color-border-subtle)" }),
  dropdownIndicator: (provided) => ({ ...provided, color: "var(--color-text-tertiary)" }),
};

export function toSelectOption(option: TimezoneOption): TimezoneSelectOption {
  return {
    ...option,
    value: option.zone,
    searchLabel: searchable(`${option.label} ${option.zone.replaceAll("_", " ")} ${option.zone} ${option.group} ${option.keywords ?? ""}`),
  };
}

function groupZoneOptions(options: TimezoneSelectOption[]): GroupBase<TimezoneSelectOption>[] {
  return TIMEZONE_GROUPS.map((group) => ({
    label: group,
    options: options.filter((option) => option.group === group),
  })).filter((group) => group.options.length > 0);
}

function formatZoneOption(option: TimezoneSelectOption, meta: FormatOptionLabelMeta<TimezoneSelectOption>) {
  if (meta.context === "value") {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden>{option.flag}</span>
        <span className="truncate font-semibold">{option.city}</span>
        <span className="truncate font-mono text-xs text-[var(--color-text-secondary)]">{option.zone}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] text-base" aria-hidden>{option.flag}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{option.city}</span>
        <span className="block truncate font-mono text-xs text-[var(--color-text-secondary)]">{option.zone}</span>
      </span>
    </span>
  );
}

function filterZoneOption(candidate: { data: TimezoneSelectOption }, inputValue: string) {
  const terms = searchable(inputValue).trim().split(/\s+/).filter(Boolean);
  return !terms.length || terms.every((term) => candidate.data.searchLabel.includes(term));
}

export function TimezoneSelect({
  inputId,
  ariaLabel,
  options,
  value,
  onChange,
  placeholder = "Search city, country or time zone",
  isDisabled = false,
}: {
  inputId: string;
  ariaLabel: string;
  options: TimezoneSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
}) {
  const selectedOption = options.find((option) => option.value === value) ?? null;
  const groupedOptions = useMemo(() => groupZoneOptions(options), [options]);
  return (
    <ReactSelect<TimezoneSelectOption, false, GroupBase<TimezoneSelectOption>>
      inputId={inputId}
      instanceId={inputId}
      aria-label={ariaLabel}
      options={groupedOptions}
      value={selectedOption}
      onChange={(newValue: SingleValue<TimezoneSelectOption>) => newValue && onChange(newValue.value)}
      styles={timezoneSelectStyles}
      formatOptionLabel={formatZoneOption}
      filterOption={filterZoneOption}
      placeholder={placeholder}
      isDisabled={isDisabled}
      isSearchable
      menuShouldScrollIntoView={false}
      maxMenuHeight={300}
      noOptionsMessage={() => "No matching time zone"}
      className="text-sm"
      classNamePrefix="darma-timezone-select"
    />
  );
}
