import { describe, expect, it } from "vitest";
import { makePair } from "../../tests/factories";
import {
  acceptedAnswers,
  cardDirection,
  pickDirection,
  speechCodesFor,
  termsFor,
} from "./direction";

describe("speechCodesFor", () => {
  const set = { langACode: "sv-SE", langBCode: "en-GB" };

  it("NH-2: maps the voice tags to prompt and answer by direction", () => {
    expect(speechCodesFor(set, "AtoB")).toEqual({
      prompt: "sv-SE",
      answer: "en-GB",
    });
    expect(speechCodesFor(set, "BtoA")).toEqual({
      prompt: "en-GB",
      answer: "sv-SE",
    });
  });

  it("NH-2: leaves missing tags undefined", () => {
    expect(speechCodesFor({}, "AtoB")).toEqual({
      prompt: undefined,
      answer: undefined,
    });
  });
});

describe("pickDirection", () => {
  it("FR-TRN-3: returns a forced direction regardless of rng", () => {
    expect(pickDirection("AtoB", () => 0.99)).toBe("AtoB");
    expect(pickDirection("BtoA", () => 0)).toBe("BtoA");
  });

  it("FR-TRN-3: random mode picks either direction from rng", () => {
    expect(pickDirection("random", () => 0.1)).toBe("AtoB");
    expect(pickDirection("random", () => 0.9)).toBe("BtoA");
  });
});

describe("termsFor", () => {
  const pair = makePair({
    a: "stor",
    b: "big",
    altB: ["large"],
    altA: ["jätte"],
  });

  it("uses a as prompt and b as answer for AtoB", () => {
    expect(termsFor(pair, "AtoB")).toEqual({
      prompt: "stor",
      answer: "big",
      alternatives: ["large"],
    });
  });

  it("uses b as prompt and a as answer for BtoA", () => {
    expect(termsFor(pair, "BtoA")).toEqual({
      prompt: "big",
      answer: "stor",
      alternatives: ["jätte"],
    });
  });

  it("defaults to no alternatives", () => {
    expect(termsFor(makePair({ a: "x", b: "y" }), "AtoB").alternatives).toEqual(
      [],
    );
  });

  it("FR-SET-7: acceptedAnswers lists the main answer first", () => {
    expect(acceptedAnswers(termsFor(pair, "AtoB"))).toEqual(["big", "large"]);
  });
});

describe("cardDirection", () => {
  it.each(["writing", "hangman", "scramble"])(
    "FR-TRN-10: %s always asks for the word in language B",
    (mode) => {
      expect(cardDirection(mode, false, "BtoA")).toBe("AtoB");
      expect(cardDirection(mode, true, "BtoA")).toBe("AtoB");
      expect(cardDirection(mode, false, "AtoB")).toBe("AtoB");
    },
  );

  it("FR-TRN-10: a boss question is forced only when it is a typed one", () => {
    expect(cardDirection("boss", true, "BtoA")).toBe("AtoB");
    expect(cardDirection("boss", false, "BtoA")).toBe("BtoA");
  });

  it.each(["quiz", "flashcards", "speed", "truefalse", "matching"])(
    "FR-TRN-3: %s keeps the picked direction",
    (mode) => {
      expect(cardDirection(mode, false, "BtoA")).toBe("BtoA");
      expect(cardDirection(mode, false, "AtoB")).toBe("AtoB");
    },
  );
});
