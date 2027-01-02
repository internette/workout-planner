// The last screen the phone sent, counted on from when it came (the phone sends times as seconds from now, so the two
// clocks never need to agree), and the presses sent back (watch-app spec, rules 0-9).
import Toybox.Attention;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;

class Link {
    // The phone's message: k is none, set, rest, hold, ride or sealed (watchMessage in packages/core/src/watch/screen.ts).
    var msg as Dictionary?;
    var record as Record;
    var connected as Boolean = true;
    private var _at as Number = 0;
    private var _buzzed as Boolean = false;
    private var _note as String?;
    private var _noteUntil as Number = 0;

    function initialize() {
        record = new Record();
    }

    // ---- What the phone sent ----

    function take(data as Object?) as Void {
        if (!(data instanceof Dictionary)) {
            return;
        }
        var d = data as Dictionary;
        msg = d;
        _at = System.getTimer();
        connected = true;
        var k = kind();
        if (k.equals("rest")) {
            // A new rest, or the same one with 30 seconds more: buzz when it ends, once (rule 5).
            _buzzed = num("left") <= 0;
        }
        if (k.equals("set") || k.equals("rest") || k.equals("hold")) {
            record.start();
        } else if (k.equals("sealed")) {
            record.finish();
        } else if (k.equals("none")) {
            // The workout was left on the phone without finishing: keep what was recorded.
            record.save();
        }
    }

    function kind() as String {
        return msg == null ? "none" : str("k");
    }

    function str(key as String) as String {
        var v = msg == null ? null : msg.get(key);
        return v instanceof String ? v as String : "";
    }

    function num(key as String) as Number {
        var v = msg == null ? null : msg.get(key);
        if (v instanceof Number || v instanceof Long || v instanceof Float || v instanceof Double) {
            return (v as Numeric).toNumber();
        }
        return 0;
    }

    function flag(key as String) as Boolean {
        return msg != null && msg.get(key) == true;
    }

    // Seconds since the message came.
    function since() as Number {
        return (System.getTimer() - _at) / 1000;
    }

    // ---- Counted on the watch ----

    // The workout's clock now.
    function clock() as Number {
        return num("sec") + (flag("run") ? since() : 0);
    }

    // The rest's or the timed set's seconds left, standing still while paused.
    function left() as Number {
        if (flag("paused")) {
            return num("left");
        }
        var lead = num("lead");
        var gone = since() - lead;
        if (gone < 0) {
            gone = 0;
        }
        var l = num("left") - gone;
        return l < 0 ? 0 : l;
    }

    // A timed set's get-ready seconds before it starts counting (0 once it's counting).
    function lead() as Number {
        var l = num("lead");
        if (l <= 0) {
            return 0;
        }
        if (flag("paused")) {
            return l;
        }
        var n = l - since();
        return n < 0 ? 0 : n;
    }

    // Whether the clock is going: Pause or Resume in the menu (watchMenu in the core).
    function running() as Boolean {
        return flag("run");
    }

    function going() as Boolean {
        var k = kind();
        return k.equals("set") || k.equals("rest") || k.equals("hold") || k.equals("ride");
    }

    function tick() as Void {
        var settings = System.getDeviceSettings();
        connected = settings.phoneConnected;
        if (kind().equals("rest") && !_buzzed && !flag("paused") && left() <= 0) {
            _buzzed = true;
            buzz();
        }
    }

    // The one buzz, when a rest ends (rule 5).
    private function buzz() as Void {
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(75, 600)]);
        }
    }

    // ---- What the watch sends ----

    function hello() as Void {
        if (System.getDeviceSettings().phoneConnected) {
            Communications.transmit("hello", null, new SendListener(self));
        }
    }

    // A press (done, start, plus30, pause, resume, skip or finish): the phone does it and sends the screen back.
    function send(press as String) as Void {
        if (!System.getDeviceSettings().phoneConnected) {
            missed();
            return;
        }
        Communications.transmit({ "press" => press }, null, new SendListener(self));
    }

    // A press that couldn't reach the phone does nothing and says so (rule 9).
    function missed() as Void {
        connected = false;
        _note = Words.NOT_CONNECTED;
        _noteUntil = System.getTimer() + 3000;
    }

    // The small line at the foot: a press that didn't reach the phone, or the phone out of reach.
    function footLine() as String? {
        if (_note != null && System.getTimer() < _noteUntil) {
            return _note;
        }
        return connected ? null : Words.RECONNECTING;
    }
}

class SendListener extends Communications.ConnectionListener {
    private var _link as Link;

    function initialize(link as Link) {
        ConnectionListener.initialize();
        _link = link;
    }

    function onComplete() as Void {
    }

    function onError() as Void {
        _link.missed();
    }
}
