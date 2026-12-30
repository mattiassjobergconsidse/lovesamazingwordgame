import type { WordSet } from "../types";

/**
 * Voice language tags by language name (NH-2), in the languages users are most
 * likely to write them in: Swedish, English and the language itself. The region
 * is the one usually taught in Swedish schools.
 */
const TAGS_BY_NAME: Readonly<Record<string, string>> = Object.fromEntries(
  (
    [
      ["sv-SE", ["svenska", "swedish"]],
      ["en-GB", ["engelska", "english"]],
      ["es-ES", ["spanska", "spanish", "español", "espanol"]],
      ["fr-FR", ["franska", "french", "français", "francais"]],
      ["de-DE", ["tyska", "german", "deutsch"]],
      ["it-IT", ["italienska", "italian", "italiano"]],
      ["nb-NO", ["norska", "norwegian", "norsk"]],
      ["da-DK", ["danska", "danish", "dansk"]],
      ["fi-FI", ["finska", "finnish", "suomi"]],
      ["is-IS", ["isländska", "icelandic", "íslenska"]],
      ["nl-NL", ["nederländska", "holländska", "dutch", "nederlands"]],
      ["pt-PT", ["portugisiska", "portuguese", "português"]],
      ["pl-PL", ["polska", "polish", "polski"]],
      ["cs-CZ", ["tjeckiska", "czech", "čeština"]],
      ["hu-HU", ["ungerska", "hungarian", "magyar"]],
      ["ro-RO", ["rumänska", "romanian", "română"]],
      ["el-GR", ["grekiska", "greek", "ελληνικά"]],
      ["tr-TR", ["turkiska", "turkish", "türkçe"]],
      ["ru-RU", ["ryska", "russian", "русский"]],
      ["uk-UA", ["ukrainska", "ukrainian", "українська"]],
      ["ar-SA", ["arabiska", "arabic", "العربية"]],
      ["fa-IR", ["persiska", "farsi", "persian", "فارسی"]],
      ["hi-IN", ["hindi", "हिन्दी"]],
      ["zh-CN", ["kinesiska", "chinese", "mandarin", "中文"]],
      ["ja-JP", ["japanska", "japanese", "日本語"]],
      ["ko-KR", ["koreanska", "korean", "한국어"]],
    ] as const
  ).flatMap(([tag, names]) =>
    names.map((name) => [name.normalize("NFC"), tag] as const),
  ),
);

/**
 * Finds the voice language for a language label, so users do not have to pick one.
 *
 * @param label What the user calls the language, e.g. "Svenska".
 * @returns A BCP-47 tag, or `undefined` for names that are not known.
 */
export function guessVoiceLanguage(label: string): string | undefined {
  const name = label.normalize("NFC").trim().toLowerCase();
  return Object.hasOwn(TAGS_BY_NAME, name) ? TAGS_BY_NAME[name] : undefined;
}

/**
 * Fills in the voice languages a set does not have yet.
 *
 * @param set Any set.
 * @returns The same object when nothing could be added.
 */
export function withGuessedVoices(set: WordSet): WordSet {
  const langACode = set.langACode ?? guessVoiceLanguage(set.langA);
  const langBCode = set.langBCode ?? guessVoiceLanguage(set.langB);
  if (langACode === set.langACode && langBCode === set.langBCode) {
    return set;
  }
  return {
    ...set,
    ...(langACode === undefined ? {} : { langACode }),
    ...(langBCode === undefined ? {} : { langBCode }),
  };
}

/**
 * The voice language after a language was renamed. A voice that came from the
 * old name follows the new one; a voice the user picked themselves stays.
 *
 * @param code The current voice language.
 * @param oldLabel The language name before the edit.
 * @param newLabel The language name after the edit.
 */
export function voiceAfterRename(
  code: string | undefined,
  oldLabel: string,
  newLabel: string,
): string | undefined {
  return oldLabel !== newLabel && code === guessVoiceLanguage(oldLabel)
    ? guessVoiceLanguage(newLabel)
    : code;
}

/** The language part of a tag: "en" for "en-GB". */
function primaryLanguage(tag: string): string {
  return tag.toLowerCase().split(/[-_]/u)[0] ?? "";
}

/**
 * Picks the installed voice language that suits `tag` best: the same tag, or
 * else another region of the same language.
 *
 * @param tag The wanted BCP-47 tag.
 * @param available Tags of the installed voices.
 */
export function matchVoiceLanguage(
  tag: string,
  available: readonly string[],
): string | undefined {
  return (
    available.find(
      (candidate) => candidate.toLowerCase() === tag.toLowerCase(),
    ) ??
    available.find(
      (candidate) => primaryLanguage(candidate) === primaryLanguage(tag),
    )
  );
}
