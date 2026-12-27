// Zweisprachige Texte stehen direkt nebeneinander im Code: L("Deutsch", "English"). EPL-2.0, Link-Suite.
export type Lang = "de" | "en";
let lang: Lang = "de";
export const setLang = (l: Lang): void => { lang = l; };
export const getLang = (): Lang => lang;
export const L = (de: string, en: string): string => (lang === "de" ? de : en);
/** Text in beiden Sprachen, für Inhalte, die vor der Sprachwahl entstehen (Lektionen, Lernweg). */
export interface Txt { de: string; en: string }
export const T = (de: string, en: string): Txt => ({ de, en });
export const say = (t: Txt): string => t[lang];

/** Spieltexte stehen in der Form „Drück …“. Wird geklatscht, heißt es „Klatsch …“. Knöpfe in Anführungszeichen („Drück „Fertig““) bleiben. */
export const clapped = (t: string): string => t
  .replace(/\b([Dd])rück(?! „)/g, (_, c: string) => (c === "D" ? "Klatsch" : "klatsch")).replace(/\bTipp\b/g, "Klatsch").replace(/Mittippen/g, "Mitklatschen")
  .replace(/\bpressing\b|\btapping\b/g, "clapping").replace(/\b(Press|press|Tap)\b(?! “)/g, m => (m === "press" ? "clap" : "Clap"));
