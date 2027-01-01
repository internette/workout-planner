import type { Exercise } from "../types";
import {
  addFound,
  addLabel,
  addNote,
  ALL,
  byKit,
  foundNote,
  photoList,
  startArea,
  type Found,
} from "./photo";

// docs/specs/workout-editor.md rule 20 and docs/specs/equipment-scan.md: Add exercise's From a photo.

const ex = (name: string, o: Partial<Exercise> = {}): Exercise => ({
  name,
  sets: "3 × 8",
  weight: "40 lb",
  rest: "60 sec",
  i: "h",
  areas: ["Back"],
  ...o,
});
const found = (name: string, o: Partial<Found> = {}): Found => ({
  name,
  known: false,
  areas: ["Back"],
  muscles: [],
  equipment: ["Cable machine"],
  how: "Pull to your chest.",
  ...o,
});

describe("From a photo", () => {
  it("picking equipment lists the Spellbook ones that use it, A to Z", () => {
    const lib = [
      ex("Row", { equipment: ["Cable machine"] }),
      ex("Face Pull", { equipment: ["Cable machine"], areas: ["Shoulders"] }),
      ex("Curl", { equipment: ["Dumbbells"] }),
    ];
    const r = byKit(lib, "Cable machine");
    expect(r.result.exercises.map((x) => x.name)).toEqual(["Face Pull", "Row"]);
    expect(r.result.exercises[1]).toMatchObject({
      known: true,
      detail: "3\u00a0×\u00a08 · 40\u00a0lb",
    });
    expect(r.result.fromPhoto).toBe(false);
    expect(byKit(lib, "Barbell").problem).toBe(
      "Nothing in your Spellbook uses barbell yet. Try a photo for new ideas.",
    );
  });

  it("starts on the workout's first area that anything found trains", () => {
    expect(startArea(["Chest", "Back"], [found("Row")])).toBe("Back");
    expect(startArea(["Legs"], [found("Row")])).toBe(ALL);
  });

  it("leaves out ones in the workout, groups Spellbook then new, and shows area chips only for more than one area", () => {
    const result = {
      equipment: ["Cable machine"],
      what: "",
      fromPhoto: true,
      exercises: [
        found("Row", { known: true }),
        found("Pallof Press", { areas: ["Core"] }),
        found("Lat Pulldown", { known: true }),
      ],
    };
    const lib = [ex("Row"), ex("Lat Pulldown")];
    const v = photoList(result, lib, [ex("Lat Pulldown · Left")], ALL);
    expect(v.open.map((x) => x.name)).toEqual(["Row", "Pallof Press"]);
    expect(v.open[0].detail).toBe("3\u00a0×\u00a08 · 40\u00a0lb");
    expect(v.areas).toEqual([ALL, "Back", "Core"]);
    expect(v.groups.map((g) => g.label)).toEqual([
      "In your Spellbook",
      "New to you",
    ]);
    expect(photoList(result, lib, [], "Core").groups).toEqual([
      {
        label: "New to you",
        items: [expect.objectContaining({ name: "Pallof Press" })],
      },
    ]);
    expect(
      photoList(
        result,
        lib,
        [ex("Row"), ex("Pallof Press"), ex("Lat Pulldown")],
        ALL,
      ).allIn,
    ).toBe(true);
  });

  it("says what's on the button and under it, in the web's words", () => {
    expect(addLabel(0, "Pull Day")).toBe("Tick the ones you want");
    expect(addLabel(2, "Pull Day")).toBe("Add 2 to Pull Day");
    expect(addLabel(1, " ")).toBe("Add 1 to workout");
    expect(addNote(true, 3)).toBe(
      "New ones go in your Spellbook too · 3 coach requests left today",
    );
    expect(addNote(false, null)).toBe("");
    expect(foundNote(found("Row", { muscles: ["Lats"] }))).toBe(
      "Lats — Pull to your chest.",
    );
  });

  it("adds Spellbook ones as they are, new ones at 3 × 10 and saved to the Spellbook, each side when needed", () => {
    const r = addFound(
      [],
      [ex("Row")],
      [
        found("Row", { known: true }),
        found("Single-Arm Pulldown", { muscles: ["Lats"] }),
      ],
      { kit: true, muscles: true },
    )!;
    expect(r.list.map((e) => e.name)).toEqual([
      "Row",
      "Single-Arm Pulldown · Left",
      "Single-Arm Pulldown · Right",
    ]);
    expect(r.list[0].weight).toBe("40 lb");
    expect(r.fresh).toEqual([
      expect.objectContaining({
        name: "Single-Arm Pulldown",
        sets: "3 × 10",
        rest: "60 sec",
        equipment: ["Cable machine"],
        muscles: ["Lats"],
      }),
    ]);
    expect(r.text).toBe("2 exercises added.");
    expect(
      addFound([], [], [found("Fly")], { kit: false, muscles: false })!
        .fresh[0],
    ).not.toHaveProperty("equipment");
    expect(
      addFound([ex("Fly")], [], [found("Fly")], { kit: true, muscles: true }),
    ).toBeNull();
  });
});
