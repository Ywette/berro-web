export function splitRoutePlace(place: string) {
  const parenthetical = place.match(/^(.+?)\s*\(([^()]+\d[^()]*)\)\s*$/u);
  const commaSeparated = place.match(/^([^,\d]+),\s*([^,]*\s\d+[\p{L}/-]*(?:,.*)?)$/u);
  const parts = parenthetical ?? commaSeparated;
  if (parts) return { name: parts[1].trim(), address: parts[2].trim() };

  const normalized = place.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z]+/g, " ").trim();
  // Published by the hotel: https://hoteljurmala.com/en/about-us/kontakti
  if (/^(?:hotel )?jurmala spa(?: hotel)?(?: jurmala)?$/u.test(normalized)) {
    return { name: place, address: "Jomas iela 47/49, Jūrmala, LV-2015" };
  }
  return { name: place };
}

export function hasWrittenStreetAddress(place: string) {
  return Boolean(splitRoutePlace(place).address) ||
    (/\d/u.test(place) && /(?<!\p{L})(?:iela|bulvāris|gatve|prospekts|ceļš|laukums|aleja|puiestee|pst|tänav|tn|maantee|mnt|street|st|road|rd|avenue|ave|boulevard|blvd|rue|straße|strasse|ulica)(?!\p{L})/iu.test(place)) ||
    /^\s*\d+[\p{L}/-]*\s+\p{L}[^,]+,/u.test(place);
}

export function sameRouteLocation(from: string, to: string, fromId?: string, toId?: string) {
  return fromId && toId ? fromId === toId : from.trim() === to.trim();
}

const countryCodes = ["LV", "LT", "EE", "PL", "FI", "SE", "NO", "DK", "DE", "FR", "GB", "IE", "NL", "BE", "LU", "CZ", "SK", "AT", "CH", "IT", "ES", "PT", "IS", "UA", "BY", "RU", "MD", "RO", "BG", "HU", "HR", "SI", "RS", "BA", "ME", "MK", "AL", "GR", "TR", "US", "CA"];
const countryNames = new Map<string, string>();
for (const locale of ["lv", "en", "fr", "ru"]) {
  const display = new Intl.DisplayNames([locale], { type: "region" });
  for (const code of countryCodes) {
    const name = display.of(code);
    if (name && name !== code) countryNames.set(name.toLocaleLowerCase(), code);
  }
}

export function formatRouteAddress(address: string): string {
  const parts = address.split(",").map((part) => part.trim());
  const seen = new Set<string>();
  const result = parts.filter((part) => {
    const locality = part.match(/^(.*?)\s+pilsēta$/iu)?.[1]?.trim().toLocaleLowerCase();
    if (locality && seen.has(locality)) return false;
    seen.add(part.toLocaleLowerCase());
    return true;
  });
  const last = result.length - 1;
  if (last >= 0) result[last] = countryNames.get(result[last].toLocaleLowerCase()) ?? result[last];
  return result.join(", ");
}
