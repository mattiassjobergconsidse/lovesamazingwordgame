import { withGuessedVoices } from "../core/voiceLanguage";
import type { WordGameDatabase } from "./db";
import { getLocalStorage } from "./preferenceMirror";
import { runTransaction } from "./transaction";

/** localStorage key that remembers that older sets have been given voices. */
export const VOICES_FILLED_KEY = "lovesamazingwordgame.voicesFilled";

/**
 * Gives sets from before automatic voices (NH-2) a voice language, once per
 * browser. It must not run again: afterwards a missing voice means that the user
 * chose "No voice".
 *
 * @param db Open database.
 * @param storage Where to remember that it is done; without it nothing is changed.
 * @throws If reading or writing the sets fails; nothing is stored then.
 */
export async function fillMissingVoices(
  db: WordGameDatabase,
  storage: Storage | null = getLocalStorage(),
): Promise<void> {
  if (storage?.getItem(VOICES_FILLED_KEY) !== null) {
    return;
  }
  const tx = db.transaction("sets", "readwrite");
  await runTransaction(tx, async (track) => {
    const sets = await track(tx.store.getAll());
    await Promise.all(
      sets.flatMap((set) => {
        const filled = withGuessedVoices(set);
        return filled === set ? [] : [track(tx.store.put(filled))];
      }),
    );
  });
  try {
    storage.setItem(VOICES_FILLED_KEY, "true");
  } catch {
    // Without the mark it runs again next time, which only re-adds a voice.
  }
}
