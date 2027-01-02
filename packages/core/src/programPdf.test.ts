import * as PdfLib from "pdf-lib";
import { pdfName, programPdf } from "./programPdf";
import type { SharedProgram } from "./sharedProgram";

// docs/specs/programs.md, rule 32: Save as PDF makes a file of the program as the link would show it. The phone and
// the web app both draw it with this.

const palette = {
  ink: "#1f1a2e",
  muted: "#6b6478",
  accentDeep: "#b0306b",
  accentTint: "#fbe7f0",
  mist: "#f3f1f6",
  lineStrength: 0.1,
};

const program: SharedProgram = {
  v: 2,
  by: "Toni",
  workouts: [
    {
      name: "Push Day",
      kind: "lift",
      minutes: 45,
      icon: "h",
      iconColor: null,
      notes: "Slow on the way down",
      warmup: false,
      stretch: false,
      yoga: false,
      ride: null,
      exercises: [
        {
          name: "Bench Press",
          sets: "3 × 8",
          weight: "40 lb",
          rest: 90,
          i: "h",
          areas: [],
        },
      ],
    } as unknown as SharedProgram["workouts"][number],
  ],
  blocks: [
    { name: "Build", weeks: 3, days: [[], [0], [], [0], [], [], []] },
  ] as unknown as SharedProgram["blocks"],
};

test("it makes a PDF of the program, with its name as the title", async () => {
  const bytes = await programPdf(PdfLib, palette, "Fall routine", program);
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  const doc = await PdfLib.PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(1);
  expect(doc.getTitle()).toBe("Fall routine");
});

test("characters the PDF fonts don't have don't stop it", async () => {
  const bytes = await programPdf(PdfLib, palette, "Moon 🌙 plan", program);
  expect((await PdfLib.PDFDocument.load(bytes)).getTitle()).toBe("Moon ? plan");
});

test("the file name takes out characters file systems refuse", () => {
  expect(pdfName("Fall: routine/2")).toBe("Fall routine 2.pdf");
  expect(pdfName("  ")).toBe("Program.pdf");
});
