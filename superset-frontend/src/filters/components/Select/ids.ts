export const MAX_IDS = 1000;
export function parseIds(raw: string) {
  const tokens = raw.split(/[\s,;]+/).filter(Boolean);
  const valid = (v: string) => /^[1-9][0-9]{0,19}$/.test(v) && (v.length < 20 || v <= '18446744073709551615');
  const invalid = tokens.filter(v => !valid(v));
  const ids = [...new Set(tokens.filter(valid))];
  return { ids, invalid, duplicates: tokens.length - invalid.length - ids.length,
    ok: !invalid.length && ids.length <= MAX_IDS && raw.length <= 65536 };
}
