/** Digits only for tel: href (leading country digits, no spaces). */
export function digitsForTel(countryCode: string, national: string): string {
  const cc = countryCode.replace(/\D/g, "");
  const nat = national.replace(/\D/g, "").replace(/^0+/, "");
  if (!nat) return "";
  return cc ? `+${cc}${nat}` : nat;
}

/**
 * Human-readable phone for signature.
 * Israel (+972): +972 (52) 249 1312; US/Canada (+1, 10 digits): +1 (415) 555-0199;
 * other codes: spaced digit groups.
 */
export function formatPhoneDisplay(countryCode: string, national: string): string {
  const ccRaw = countryCode.trim().replace(/^\+/, "").replace(/\D/g, "");
  const nat = national.replace(/\D/g, "").replace(/^0+/, "");
  if (!ccRaw || !nat) return "";

  if (ccRaw === "972" && nat.length >= 9) {
    const p2 = nat.slice(0, 2);
    const mid = nat.slice(2, 5);
    const end = nat.slice(5, 9);
    return `+972 (${p2}) ${mid} ${end}`;
  }

  if (ccRaw === "1" && nat.length === 10) {
    return `+1 (${nat.slice(0, 3)}) ${nat.slice(3, 6)}-${nat.slice(6)}`;
  }

  const spaced = nat.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
  return `+${ccRaw} ${spaced}`;
}

export function hasPrimaryPhone(
  countryCode: string,
  national: string,
): boolean {
  const cc = countryCode.replace(/\D/g, "");
  const nat = national.replace(/\D/g, "").replace(/^0+/, "");
  return Boolean(cc) && nat.length >= 8;
}
