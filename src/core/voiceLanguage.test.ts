import { describe, expect, it } from "vitest";
import { makeSet } from "../../tests/factories";
import {
  guessVoiceLanguage,
  matchVoiceLanguage,
  voiceAfterRename,
  withGuessedVoices,
} from "./voiceLanguage";

describe("guessVoiceLanguage", () => {
  it.each([
    ["Svenska", "sv-SE"],
    [" engelska ", "en-GB"],
    ["ENGLISH", "en-GB"],
    ["Español", "es-ES"],
    ["Franc\u0327ais", "fr-FR"],
    ["Tyska", "de-DE"],
  ])("NH-2: %s speaks %s", (label, tag) => {
    expect(guessVoiceLanguage(label)).toBe(tag);
  });

  it("NH-2: does not guess for unknown names", () => {
    expect(guessVoiceLanguage("Klingon")).toBeUndefined();
    expect(guessVoiceLanguage("")).toBeUndefined();
    expect(guessVoiceLanguage("constructor")).toBeUndefined();
  });
});

describe("withGuessedVoices", () => {
  it("NH-2: fills in only what is missing", () => {
    const set = makeSet({ langBCode: "en-US" });
    expect(withGuessedVoices(set)).toEqual({ ...set, langACode: "sv-SE" });
  });

  it("NH-2: returns the same set when there is nothing to add", () => {
    const unknown = makeSet({ langA: "Klingon", langB: "Elvish" });
    expect(withGuessedVoices(unknown)).toBe(unknown);
    const complete = makeSet({ langACode: "sv-FI", langBCode: "en-US" });
    expect(withGuessedVoices(complete)).toBe(complete);
  });
});

describe("voiceAfterRename", () => {
  it("NH-2: an automatic voice follows the new name", () => {
    expect(voiceAfterRename("en-GB", "English", "Spanska")).toBe("es-ES");
    expect(voiceAfterRename("en-GB", "English", "Klingon")).toBeUndefined();
    expect(voiceAfterRename(undefined, "Klingon", "Tyska")).toBe("de-DE");
  });

  it("NH-2: a choice made by the user stays", () => {
    expect(voiceAfterRename("en-US", "English", "Engelska")).toBe("en-US");
    expect(voiceAfterRename(undefined, "English", "English")).toBeUndefined();
    expect(voiceAfterRename(undefined, "English", "Tyska")).toBeUndefined();
  });
});

describe("matchVoiceLanguage", () => {
  it("NH-2: prefers the same region, then the same language", () => {
    expect(matchVoiceLanguage("en-GB", ["en-US", "en-gb"])).toBe("en-gb");
    expect(matchVoiceLanguage("en-GB", ["sv-SE", "en-US"])).toBe("en-US");
    expect(matchVoiceLanguage("en-GB", ["sv-SE"])).toBeUndefined();
    expect(matchVoiceLanguage("en-GB", [])).toBeUndefined();
  });
});
