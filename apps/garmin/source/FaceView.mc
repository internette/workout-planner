// The watch's screens (watch-app spec, rules 1-9; fenix 7 mockup option B): the set with heart rate and the clock,
// the rest with its ring, a timed set, a ride or run, and Workout sealed.
import Toybox.Activity;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

class FaceView extends WatchUi.View {
    private var _link as Link;

    function initialize(link as Link) {
        View.initialize();
        _link = link;
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Colors.INK, Colors.PAGE);
        dc.clear();
        var k = _link.kind();
        if (k.equals("set")) {
            drawSet(dc);
        } else if (k.equals("rest")) {
            drawRest(dc);
        } else if (k.equals("hold")) {
            drawHold(dc);
        } else if (k.equals("ride")) {
            drawRide(dc);
        } else if (k.equals("sealed")) {
            drawSealed(dc);
        } else {
            var line = _link.str("line");
            wrapped(dc, line.length() > 0 ? line : Words.NONE, Graphics.FONT_SMALL, Colors.INK, 0.5);
        }
        var foot = _link.footLine();
        if (foot != null) {
            wrapped(dc, foot, Graphics.FONT_XTINY, Colors.SLATE, 0.88);
        }
    }

    // ---- Screens ----

    // Rule 2: the set card's words, with heart rate and the clock under them, and the START hint at the top right.
    private function drawSet(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        if (_link.flag("paused")) {
            text(dc, w / 2, h * 0.14, Graphics.FONT_XTINY, Colors.ACCENT, Words.PAUSED);
        } else {
            var b = _link.str("button");
            if (b.equals("done") || b.equals("start")) {
                startHint(dc, b.equals("done") ? Words.DONE_HINT : Words.START_HINT);
            }
        }
        text(dc, w / 2, h * 0.27, Graphics.FONT_XTINY, Colors.SLATE, _link.str("label"));
        fitted(dc, _link.str("name"), Graphics.FONT_SMALL, Colors.INK, 0.40);
        text(dc, w / 2, h * 0.56, Graphics.FONT_MEDIUM, Colors.INK, _link.str("what"));
        heartAndClock(dc, h * 0.72);
    }

    // Rule 4: Rest, the time left, a ring that empties, what's next, and +30 sec by UP (middle left).
    private function drawRest(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var left = _link.left();
        ring(dc, left, _link.num("total"));
        text(dc, w / 2, h * 0.28, Graphics.FONT_XTINY, Colors.SLATE, Words.REST);
        text(dc, w / 2, h * 0.47, Graphics.FONT_NUMBER_MEDIUM, Colors.INK, mmss(left));
        fitted(dc, _link.str("next"), Graphics.FONT_XTINY, Colors.SLATE, 0.66);
        if (_link.flag("paused")) {
            text(dc, w / 2, h * 0.76, Graphics.FONT_XTINY, Colors.ACCENT, Words.PAUSED);
        } else {
            dc.setColor(Colors.ACCENT, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w * 0.1, h * 0.47, Graphics.FONT_XTINY, Words.PLUS30, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        }
    }

    // Rule 3: a timed set counts down on the watch as on the phone.
    private function drawHold(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var lead = _link.lead();
        var left = _link.left();
        ring(dc, lead > 0 ? _link.num("total") : left, _link.num("total"));
        text(dc, w / 2, h * 0.24, Graphics.FONT_XTINY, Colors.SLATE, _link.str("label"));
        fitted(dc, _link.str("name"), Graphics.FONT_SMALL, Colors.INK, 0.35);
        text(dc, w / 2, h * 0.54, Graphics.FONT_NUMBER_MEDIUM, Colors.INK, lead > 0 ? lead.toString() : mmss(left));
        if (_link.flag("paused")) {
            text(dc, w / 2, h * 0.74, Graphics.FONT_XTINY, Colors.ACCENT, Words.PAUSED);
        } else {
            heartAndClock(dc, h * 0.74);
        }
    }

    // Rule 8: a ride or run shows its name, the clock and heart rate.
    private function drawRide(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        if (!_link.running()) {
            text(dc, w / 2, h * 0.18, Graphics.FONT_XTINY, Colors.ACCENT, Words.PAUSED);
        }
        fitted(dc, _link.str("name"), Graphics.FONT_SMALL, Colors.INK, 0.32);
        text(dc, w / 2, h * 0.5, Graphics.FONT_NUMBER_MEDIUM, Colors.INK, clockText(_link.clock()));
        heart(dc, w / 2, h * 0.7);
    }

    // Rule 7: Workout sealed, its name, minutes, and what the watch measured.
    private function drawSealed(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        text(dc, w / 2, h * 0.2, Graphics.FONT_XTINY, Colors.SLATE, Words.SEALED);
        fitted(dc, _link.str("name"), Graphics.FONT_SMALL, Colors.INK, 0.33);
        var values = [_link.num("min").toString()] as Array<String>;
        var labels = [Words.MIN] as Array<String>;
        var rec = _link.record;
        if (rec.avgHr > 0) {
            values.add(rec.avgHr.toString());
            labels.add(Words.BPM);
        }
        if (rec.calories > 0) {
            values.add(rec.calories.toString());
            labels.add(Words.CAL);
        }
        var n = values.size();
        for (var i = 0; i < n; i++) {
            var x = w * (i + 1) / (n + 1);
            text(dc, x, h * 0.5, Graphics.FONT_MEDIUM, Colors.INK, values[i]);
            text(dc, x, h * 0.6, Graphics.FONT_XTINY, Colors.SLATE, labels[i]);
        }
        wrapped(dc, _link.str("line"), Graphics.FONT_XTINY, Colors.SLATE, 0.75);
    }

    // ---- Pieces ----

    // The START button's hint: a short arc by the button (top right) and its words under the top edge.
    private function startHint(dc as Graphics.Dc, words as String) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        dc.setColor(Colors.ACCENT, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(6);
        dc.drawArc(w / 2, h / 2, w / 2 - 4, Graphics.ARC_COUNTER_CLOCKWISE, 20, 40);
        dc.setPenWidth(1);
        dc.drawText(w / 2, h * 0.14, Graphics.FONT_XTINY, words, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // The ring round the edge: full at the start of a rest, empty at its end.
    private function ring(dc as Graphics.Dc, left as Number, total as Number) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var r = w / 2 - 6;
        dc.setPenWidth(6);
        dc.setColor(Colors.TRACK, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(w / 2, h / 2, r);
        if (total > 0 && left > 0) {
            dc.setColor(Colors.ACCENT, Graphics.COLOR_TRANSPARENT);
            if (left >= total) {
                dc.drawCircle(w / 2, h / 2, r);
            } else {
                var sweep = 360 * left / total;
                if (sweep > 0) {
                    dc.drawArc(w / 2, h / 2, r, Graphics.ARC_CLOCKWISE, 90, 90 - sweep);
                }
            }
        }
        dc.setPenWidth(1);
    }

    // "♥ 128 · 14:32": heart rate read by the watch, then the workout's clock.
    private function heartAndClock(dc as Graphics.Dc, y as Numeric) as Void {
        var w = dc.getWidth();
        var hr = heartRate();
        var words = (hr > 0 ? hr.toString() : "--") + "  ·  " + clockText(_link.clock());
        var tw = dc.getTextWidthInPixels(words, Graphics.FONT_TINY);
        var x = (w - tw) / 2 + 8;
        heartMark(dc, x - 12, y);
        dc.setColor(Colors.SLATE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, Graphics.FONT_TINY, words, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function heart(dc as Graphics.Dc, cx as Numeric, y as Numeric) as Void {
        var hr = heartRate();
        var words = hr > 0 ? hr.toString() : "--";
        var tw = dc.getTextWidthInPixels(words, Graphics.FONT_TINY);
        var x = cx - tw / 2 + 8;
        heartMark(dc, x - 12, y);
        dc.setColor(Colors.SLATE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, Graphics.FONT_TINY, words, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // A small heart in the accent, drawn from two circles and a point (the watch's fonts have no heart).
    private function heartMark(dc as Graphics.Dc, cx as Numeric, cy as Numeric) as Void {
        dc.setColor(Colors.ACCENT, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(cx - 3, cy - 2, 4);
        dc.fillCircle(cx + 3, cy - 2, 4);
        dc.fillPolygon([[cx - 7, cy], [cx + 7, cy], [cx, cy + 7]]);
    }

    private function heartRate() as Number {
        var info = Activity.getActivityInfo();
        if (info != null && info.currentHeartRate != null) {
            return info.currentHeartRate as Number;
        }
        return 0;
    }

    private function text(dc as Graphics.Dc, x as Numeric, y as Numeric, font as Graphics.FontType, color as Graphics.ColorType, words as String) as Void {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, font, words, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // One line, cut short with an ellipsis to fit the round face.
    private function fitted(dc as Graphics.Dc, words as String, font as Graphics.FontType, color as Graphics.ColorType, yFrac as Float) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var line = Graphics.fitTextToArea(words, font, w * 0.78, dc.getFontHeight(font), true);
        text(dc, w / 2, h * yFrac, font, color, line != null ? line : words);
    }

    // Up to three lines, broken to fit.
    private function wrapped(dc as Graphics.Dc, words as String, font as Graphics.FontType, color as Graphics.ColorType, yFrac as Float) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var lines = Graphics.fitTextToArea(words, font, w * 0.7, dc.getFontHeight(font) * 3, true);
        text(dc, w / 2, h * yFrac, font, color, lines != null ? lines : words);
    }

    private function mmss(s as Number) as String {
        return (s / 60).format("%d") + ":" + (s % 60).format("%02d");
    }

    private function clockText(s as Number) as String {
        if (s >= 3600) {
            return (s / 3600).format("%d") + ":" + ((s % 3600) / 60).format("%02d") + ":" + (s % 60).format("%02d");
        }
        return mmss(s);
    }
}
