import {
  collecting,
  compassWay,
  glimmersFor,
  glimmersInReach,
  pouchOf,
  pouchStars,
  pouchWords,
  stopQuestion,
  startNote,
} from "./card";
import { newTrack, type Track } from "./track";

// docs/specs/moonwalk.md rules 1–6 and 13: the card on a Run/Walk or Cycling session, shared by the web and the phone.

const now = new Date(2027, 0, 2, 10);
const at = (o: Partial<Track> = {}): Track => ({
  ...newTrack(false),
  last: { lat: 40, lon: -105, acc: 5, t: 0 },
  ...o,
});

describe("the Moonwalk card", () => {
  it("fills the pouch a star a quarter mile on foot, two more with a Seed Star, up to 12", () => {
    expect(pouchStars(at({ credit: 0.6 }), null)).toBe(2);
    expect(pouchStars(at({ credit: 0.6 }), "seed")).toBe(4);
    expect(pouchStars(at({ credit: 10 }), "seed")).toBe(12);
  });

  it("finds the same glimmers for the same spot and day, and leaves out ones picked up", () => {
    const a = glimmersFor(at(), null, new Set(), undefined, now);
    expect(a.length).toBeGreaterThan(0);
    expect(glimmersFor(at(), null, new Set(), undefined, now)).toEqual(a);
    expect(
      glimmersFor(at(), null, new Set([a[0].key]), undefined, now).some(
        (g) => g.key === a[0].key,
      ),
    ).toBe(false);
    expect(
      glimmersFor(at(), "lure", new Set(), undefined, now).length,
    ).toBeGreaterThan(a.length);
  });

  it("picks up a glimmer within 30 m, not on a rough fix", () => {
    // Standing on a glimmer: the nearest one around that spot.
    const g = collecting({
      track: at(),
      fx: null,
      gone: new Set(),
      clock: "running",
      now,
    }).glimmers[0];
    let on = at({ last: { lat: g.lat, lon: g.lon, acc: 5, t: 0 } });
    const there = collecting({
      track: on,
      fx: null,
      gone: new Set(),
      clock: "running",
      now,
    }).glimmers[0];
    on = at({ last: { lat: there.lat, lon: there.lon, acc: 5, t: 0 } });
    expect(
      glimmersInReach(on, null, new Set(), now).map((x) => x.key),
    ).toContain(there.key);
    expect(
      glimmersInReach(
        { ...on, last: { ...on.last!, acc: 50 } },
        null,
        new Set(),
        now,
      ),
    ).toEqual([]);
  });

  it("says where it stands with the clock", () => {
    expect(
      collecting({ track: at(), fx: null, gone: new Set(), clock: "none", now })
        .status,
    ).toBe("Starts when you start the timer.");
    expect(
      collecting({
        track: at(),
        fx: null,
        gone: new Set(),
        clock: "paused",
        now,
      }).status,
    ).toBe("Paused with the timer.");
    expect(
      collecting({
        track: at({ last: null }),
        fx: null,
        gone: new Set(),
        clock: "running",
        now,
      }).status,
    ).toBe("Finding where you are…");
    const c = collecting({
      track: at({ miles: 0.3, credit: 0.3 }),
      fx: "net",
      gone: new Set(),
      clock: "running",
      now,
    });
    expect(c.status).toBe(
      "Collecting. Keep this screen open to count every step.",
    );
    expect(c.next).toBe("0.20 mi to the next star");
    expect(c.charmNote).toBe("Wide Net: collect from 80 m away today.");
    expect(c.nearby).toMatch(/nearby\. The nearest, \w+, is \d+ m away\.$/);
    expect(c.map!.glimmers.length).toBe(c.glimmers.length);
  });

  it("points a Star Compass in words", () => {
    expect(compassWay({ lat: 40, lon: -105 }, { lat: 40.01, lon: -105 })).toBe(
      "north",
    );
    expect(compassWay({ lat: 40, lon: -105 }, { lat: 40, lon: -104.99 })).toBe(
      "east",
    );
  });

  it("asks before stopping only with something to lose", () => {
    expect(stopQuestion(at(), 0)).toBeNull();
    expect(stopQuestion(at({ miles: 0.6 }), 2)!.body).toBe(
      "The 2 stars in your pouch and the 0.60 mi so far go. Finds you’ve picked up stay in your Starbook.",
    );
  });

  it("opens the pouch the same way every time for a session", () => {
    const t = at({ miles: 1, credit: 1 });
    const a = pouchOf("e1", t, [], false, null, now);
    expect(a).toHaveLength(4);
    expect(pouchOf("e1", t, [], false, null, now)).toEqual(a);
    expect(pouchWords({ finds: a, miles: 1, ride: false }).title).toBe(
      "Your pouch opened",
    );
    expect(pouchWords({ finds: [], miles: 0.1, ride: true }).note).toBe(
      "Stars start at a mile, so a little longer opens your first.",
    );
    expect(startNote(true)).toContain("a star every mile");
  });
});
