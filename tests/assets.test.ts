/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MASCOT_IDS } from "../src/core/mascots";

/** Every mascot image as a data URL, which reveals its size without file access. */
const IMAGES = import.meta.glob<string>("../src/assets/mascots/*", {
  query: "?inline",
  import: "default",
  eager: true,
});
/** The whole pool is downloaded for offline use (NH-1), so it has to stay small. */
const MAX_TOTAL_BYTES = 500_000;
/** Base64 needs four characters for three bytes. */
const BYTES_PER_CHARACTER = 3 / 4;

describe("mascot artwork", () => {
  it("NH-12: every mascot has an image and all of them together are light", () => {
    const files = Object.keys(IMAGES).map((path) => path.split("/").at(-1));
    expect(files.sort()).toEqual(MASCOT_IDS.map((id) => `${id}.webp`).sort());

    const characters = Object.values(IMAGES).join("").length;
    expect(characters).toBeGreaterThan(10_000);
    expect(characters * BYTES_PER_CHARACTER).toBeLessThan(MAX_TOTAL_BYTES);
  });
});

describe("shared button styles", () => {
  // Read from disk, because Vitest replaces imported stylesheets with empty ones.
  const sharedCss = readFileSync("src/components/common/common.css", "utf8");
  const appCss = readFileSync("src/App.css", "utf8");

  it("NH-8: the variants follow the base in one file, so they are not overridden", () => {
    const base = sharedCss.indexOf("\n.button {");

    expect(base).toBeGreaterThan(-1);
    expect(sharedCss.indexOf("\n.button-secondary {")).toBeGreaterThan(base);
    expect(sharedCss.indexOf("\n.button-danger {")).toBeGreaterThan(base);
    expect(appCss).not.toMatch(/^\.button\b/mu);
  });
});
