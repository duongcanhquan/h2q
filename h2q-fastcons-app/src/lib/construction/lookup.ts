export type LookupOption = { id: string; label: string; hint?: string };

function fold(value: string) {
  return value.trim().toLocaleLowerCase("vi");
}

export function lookupHits(options: LookupOption[], query: string) {
  const key = fold(query);
  const rows = key
    ? options.filter((option) => `${option.label} ${option.hint || ""}`.toLocaleLowerCase("vi").includes(key))
    : options;
  return rows.slice(0, 8);
}

export function canCreateLookup(options: LookupOption[], query: string) {
  const key = fold(query);
  if (!key) return false;
  return !options.some((option) => fold(option.label).includes(key) || fold(option.hint || "").includes(key));
}
