import {
  ICON_CHOICES,
  ICON_COLOR_KEYS,
  iconAfterType,
  iconEdit,
  shownIcon,
  typeIcon,
} from "./icon";

// docs/specs/workout-editor.md, rules 1 and 7–8: the workout's icon and color, and each exercise's icon.

describe("icons in Edit", () => {
  it("offers every workout icon, and five colors with the theme color first", () => {
    expect(ICON_CHOICES).toEqual([
      "h",
      "v",
      "d",
      "bike",
      "flower",
      "lunge",
      "run",
    ]);
    expect(ICON_COLOR_KEYS[0]).toBe("accent");
    expect(ICON_COLOR_KEYS).toHaveLength(5);
  });

  it("shows the icon picked, else the saved one, else the type’s own", () => {
    expect(shownIcon("v", "d")).toBe("v");
    expect(shownIcon(null, "d")).toBe("d");
    expect(shownIcon(null, null)).toBe("h");
    expect(shownIcon(null, null, { run: true })).toBe("run");
    expect(typeIcon({})).toBe("bike");
  });

  it("lets the type set a new workout’s icon unless one was picked by hand (rule 1)", () => {
    expect(iconAfterType(null, "stretch")).toBe("lunge");
    expect(iconAfterType("lunge", "yoga")).toBe("flower");
    expect(iconAfterType("flower", "lift")).toBeNull();
    expect(iconAfterType("v", "stretch")).toBe("v");
  });

  it("sends only what was picked and differs from what’s saved", () => {
    expect(
      iconEdit({
        picked: null,
        pickedColor: null,
        saved: "h",
        savedColor: null,
      }),
    ).toEqual({});
    expect(
      iconEdit({
        picked: "h",
        pickedColor: null,
        saved: "h",
        savedColor: null,
      }),
    ).toEqual({});
    expect(
      iconEdit({
        picked: "v",
        pickedColor: "#7C8FC9",
        saved: "h",
        savedColor: null,
      }),
    ).toEqual({ icon: "v", iconColor: "#7C8FC9" });
  });
});
