import { iconColorHexes, iconColorKey, iconDrawColor } from "./iconColor";

// docs/specs/workout-editor.md rule 8 and phone-app rule 44: a workout's icon color, saved as the web saves it and
// drawn in the theme's own shade.

const light = {
  accent: "#E0679A",
  periwinkle: "#7C8FC9",
  teal: "#5EC4D6",
  slate: "#5C6684",
  peach: "#F0A385",
};
const dark = {
  accent: "#F29BC0",
  periwinkle: "#9AAAE0",
  teal: "#7FD6E4",
  slate: "#A3ACC6",
  peach: "#F5B9A1",
};

describe("icon colors", () => {
  it("saves each color as the light theme’s hex, Pink first", () => {
    expect(iconColorHexes(light)[0]).toEqual({ key: "accent", hex: "#E0679A" });
    expect(iconColorHexes(light).map((c) => c.key)).toEqual([
      "accent",
      "periwinkle",
      "teal",
      "slate",
      "peach",
    ]);
  });

  it("knows a saved color by its hex, in any case", () => {
    expect(iconColorKey("#7c8fc9", light)).toBe("periwinkle");
    expect(iconColorKey("#123456", light)).toBeNull();
    expect(iconColorKey(null, light)).toBeNull();
  });

  it("draws it in the theme now, and none in the accent", () => {
    expect(iconDrawColor("#7C8FC9", light, dark)).toBe("#9AAAE0");
    expect(iconDrawColor(null, light, dark)).toBe("#F29BC0");
    expect(iconDrawColor("#123456", light, dark)).toBe("#123456");
  });
});
