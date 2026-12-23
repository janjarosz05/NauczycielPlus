/** Tytuły, które dostaje nowy materiał, zanim nauczyciel albo temat nada mu własny. */
const DEFAULTS = ["", "Nowa klasówka", "Nowa prezentacja", "Nowy filmik"];

export const isDefaultTitle = (title: string) => DEFAULTS.includes(title.trim());

/** Materiał bez własnego tytułu bierze go z tematu: na wydruku, slajdzie i liście lepiej niż „Nowa klasówka”. */
export function titleFromTopic(title: string, topic: string): string {
  const t = topic.trim();
  return isDefaultTitle(title) && t ? t.charAt(0).toLocaleUpperCase("pl") + t.slice(1) : title;
}
