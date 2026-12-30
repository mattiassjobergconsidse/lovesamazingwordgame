import { useCallback } from "react";
import { matchVoiceLanguage } from "../core/voiceLanguage";
import { useVoiceLanguages } from "./useVoiceLanguages";

/**
 * Tells whether this device can speak a language (NH-2). Voices are chosen
 * automatically by language name, so a set can ask for one that is not installed.
 *
 * @returns A check that is true while the browser has not listed any voices yet.
 */
export function useSpeakable(): (lang: string | undefined) => boolean {
  const voices = useVoiceLanguages();
  return useCallback(
    (lang) =>
      lang !== undefined &&
      (voices.length === 0 || matchVoiceLanguage(lang, voices) !== undefined),
    [voices],
  );
}
