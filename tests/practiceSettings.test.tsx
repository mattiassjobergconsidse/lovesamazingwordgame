import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { App } from "../src/App";
import { openAppDb } from "../src/storage/db";
import { loadSettings } from "../src/storage/settingsRepo";
import { deleteAppDatabase, makeSettings } from "./factories";
import { seedDatabase, setWithPairs } from "./seed";

beforeEach(() => {
  window.location.hash = "#/settings";
});

afterEach(async () => {
  localStorage.clear();
  await deleteAppDatabase();
});

async function storedSettings() {
  const db = await openAppDb();
  try {
    return await loadSettings(db);
  } finally {
    db.close();
  }
}

describe("practice settings", () => {
  it("FR-SETT-1: words per session, direction and accents are shown, changed and stored", async () => {
    await seedDatabase({ settings: makeSettings() });
    const user = userEvent.setup();
    const { container } = render(<App />);
    const size = await screen.findByRole("combobox", {
      name: "Words per session",
    });
    const direction = screen.getByRole("combobox", {
      name: "Language of the question",
    });
    expect(size).toHaveValue("20");
    expect(direction).toHaveValue("random");

    await user.selectOptions(size, "All words");
    await user.selectOptions(direction, "Always your own language");
    await user.click(screen.getByRole("checkbox", { name: /missing accents/ }));

    await waitFor(async () => {
      expect(await storedSettings()).toMatchObject({
        sessionSize: "all",
        directionMode: "AtoB",
        ignoreAccents: true,
      });
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("FR-TRN-2: a smaller session size is used by the next session", async () => {
    const { set, pairs } = setWithPairs(
      "Week 1",
      Array.from({ length: 15 }, (_, index): [string, string] => [
        `ord${String(index)}`,
        `word${String(index)}`,
      ]),
    );
    await seedDatabase({
      sets: [set],
      pairs,
      settings: makeSettings({ activeSetId: set.id }),
    });
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Words per session" }),
      "10",
    );

    window.location.hash = "#/train/writing";

    expect(await screen.findByText("10 words in this session")).toBeVisible();
  });
});
