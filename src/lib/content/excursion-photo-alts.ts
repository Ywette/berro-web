import type { Locale } from "@/lib/i18n/locale";

/**
 * Alt texts for excursion photos, keyed by file name so that a replaced photo
 * does not inherit the old description.
 */
const photoAlts: Record<string, Record<Locale, string>> = {
  // Husky winter excursion
  "1798456521584-fce097a9.jpg": {
    lv: "Sibīrijas haskiji sniegā ziemas ekskursijas laikā",
    en: "Siberian huskies in the snow during a winter excursion",
    fr: "Huskies de Sibérie dans la neige lors d’une excursion hivernale",
    ru: "Сибирские хаски на снегу во время зимней экскурсии",
  },
  "1798456521554-37dac737.png": {
    lv: "Brauciens haskiju vilktās kamanās ziemā Vidzemē",
    en: "Husky sled ride in winter in Vidzeme",
    fr: "Balade en traîneau tiré par des huskies en hiver en Vidzeme",
    ru: "Катание на упряжке хаски зимой в Видземе",
  },
  "1798456521543-309bbce2.png": {
    lv: "Ugunskurs un karsta bļoda ziemas ekskursijas laikā",
    en: "A campfire with a steaming bowl during a winter excursion",
    fr: "Un feu avec un bol fumant lors d’une excursion hivernale",
    ru: "Костёр и миска с паром во время зимней экскурсии",
  },
  "1798456521536-3a4e0155.png": {
    lv: "Haskiju pajūgi uz apsnigta lauku ceļa",
    en: "Husky sled teams on a snowy country road",
    fr: "Attelages de huskies sur une route de campagne enneigée",
    ru: "Упряжки хаски на заснеженной просёлочной дороге",
  },
};

export function excursionPhotoAlt(src: string, locale: Locale): string {
  return photoAlts[src.split("/").pop() ?? ""]?.[locale] ?? "";
}
