// The term of a ban: the choice in the forms of judges and the text that Main writes in front of the comment.
export const BAN_DAYS = [1, 3, 7, 14, 30, 90];
export const MAX_BAN_DAYS = 365;

const russian = new Intl.PluralRules("ru");
const dayWord = {one: "день", few: "дня", many: "дней", other: "дня"};
// Written by ASG.Contracts BanTerm.Describe on Main. A ban without an end has no such text.
const TERM = /^Бан на (\d{1,3}) (?:день|дня|дней), до (\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}) МСК\.\s*/;

export const dayCount = (days, language) => language === "en" ? `${days} ${days === 1 ? "day" : "days"}` : `${days} ${dayWord[russian.select(days)]}`;

/** Choices of the term. The first is empty on purpose: a judge must say how long, no length is assumed. */
export function banTermChoices(language) {
  const en = language === "en";
  return [["", en ? "Choose a term" : "Выберите срок"], ...BAN_DAYS.map(days => [String(days), dayCount(days, language)]),
    ["custom", en ? "Another number of days" : "Другое число дней"], ["forever", en ? "No end date" : "Бессрочно"]];
}

/** The days of a ban, null for a ban without an end, undefined when the choice is missing or wrong. */
export function readBanDays(choice, custom) {
  if (choice === "forever") return null;
  const value = choice === "custom" ? String(custom ?? "").trim() : String(choice ?? "");
  const days = /^\d{1,3}$/.test(value) ? Number(value) : 0;
  return days >= 1 && days <= MAX_BAN_DAYS ? days : undefined;
}

/** Splits the text of a ban into its term and the comment of the judge; term is null for a ban without an end. */
export function splitBanTerm(text) {
  const found = TERM.exec(text || "");
  return found ? {term: {days: Number(found[1]), until: found[2]}, comment: text.slice(found[0].length)} : {term: null, comment: text || ""};
}

export const banTermText = (term, language) => language === "en"
  ? `${dayCount(term.days, "en")}, until ${term.until} Moscow time` : `${dayCount(term.days, "ru")}, до ${term.until} МСК`;

/** The public text of a ban in the language of the page. The comment itself is not translated. */
export function banReason(text, language) {
  const {term, comment} = splitBanTerm(text);
  return term ? `${language === "en" ? "Ban for" : "Бан на"} ${banTermText(term, language)}. ${comment}`.trim() : comment;
}
