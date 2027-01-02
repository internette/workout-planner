// The watch's colors: the design system's dark-theme tokens (packages/design-system/src/colors/dark.ts), copied here
// because Monkey C can't read them. Keep them in step when those change. The face is black, as Garmin's apps are.
import Toybox.Graphics;
import Toybox.Lang;

module Colors {
    const PAGE = Graphics.COLOR_BLACK;
    const INK = Graphics.COLOR_WHITE;
    // slate (dark theme): small labels and secondary lines.
    const SLATE = 0xC9BCCB;
    // accent (dark theme): the button hints, the heart and the rest ring.
    const ACCENT = 0xF06FA6;
    // accentTint (dark theme): the empty part of the ring.
    const TRACK = 0x45223A;
}
