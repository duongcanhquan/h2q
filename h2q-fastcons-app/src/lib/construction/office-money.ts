export function hideMoneyFields<T extends object>(row: T, keys: (keyof T)[], visible: boolean): T {
  if (visible) return row;
  const next = { ...row };
  for (const key of keys) next[key] = 0 as T[keyof T];
  return next;
}
