import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deleteAppDatabase, makeSet } from "../../tests/factories";
import { openAppDb, type WordGameDatabase } from "./db";
import { loadLibrary, putSet } from "./setsRepo";
import { fillMissingVoices, VOICES_FILLED_KEY } from "./voiceBackfill";

let db: WordGameDatabase;

beforeEach(async () => {
  localStorage.clear();
  db = await openAppDb();
});

afterEach(async () => {
  db.close();
  localStorage.clear();
  await deleteAppDatabase();
});

const onlySet = async () => (await loadLibrary(db)).sets[0];

describe("fillMissingVoices", () => {
  it("NH-2: gives older sets voices and keeps everything else", async () => {
    const set = makeSet({ langBCode: "en-US" });
    await putSet(db, set);

    await fillMissingVoices(db);

    expect(await onlySet()).toEqual({ ...set, langACode: "sv-SE" });
  });

  it("NH-2: runs only once, so a voice the user removes stays removed", async () => {
    await fillMissingVoices(db);
    expect(localStorage.getItem(VOICES_FILLED_KEY)).toBe("true");
    const set = makeSet();
    await putSet(db, set);

    await fillMissingVoices(db);

    expect(await onlySet()).toEqual(set);
  });

  it("NH-2: changes nothing when it could not remember that it ran", async () => {
    const set = makeSet();
    await putSet(db, set);

    await fillMissingVoices(db, null);

    expect(await onlySet()).toEqual(set);
  });
});
