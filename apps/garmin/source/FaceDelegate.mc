// The watch's buttons (watch-app spec, rules 3, 4, 6, 7 and 10): START is Done set (or Start set), UP is +30 sec in a
// rest, holding UP opens the menu, and BACK closes the app. Taps do nothing.
import Toybox.Lang;
import Toybox.WatchUi;

class FaceDelegate extends WatchUi.BehaviorDelegate {
    private var _link as Link;

    function initialize(link as Link) {
        BehaviorDelegate.initialize();
        _link = link;
    }

    // START (top right).
    function onSelect() as Boolean {
        if (_link.kind().equals("set") && !_link.flag("paused")) {
            var b = _link.str("button");
            if (b.equals("done") || b.equals("start")) {
                _link.send(b);
            }
        }
        return true;
    }

    // UP (middle left), pressed.
    function onPreviousPage() as Boolean {
        if (_link.kind().equals("rest") && !_link.flag("paused")) {
            _link.send("plus30");
        }
        return true;
    }

    function onNextPage() as Boolean {
        return true;
    }

    // A brush of the wrist can't log a set (rule 10).
    function onTap(evt as WatchUi.ClickEvent) as Boolean {
        return true;
    }

    // UP, held (rule 6).
    function onMenu() as Boolean {
        if (!_link.going()) {
            return true;
        }
        var menu = new WatchUi.Menu2({ :title => "Moonshot" });
        menu.addItem(new WatchUi.MenuItem(_link.running() ? Words.PAUSE : Words.RESUME, null, _link.running() ? "pause" : "resume", null));
        if (_link.kind().equals("rest") && _link.running()) {
            menu.addItem(new WatchUi.MenuItem(Words.SKIP, null, "skip", null));
        }
        menu.addItem(new WatchUi.MenuItem(Words.FINISH, null, "finish", null));
        WatchUi.pushView(menu, new WorkoutMenuDelegate(_link), WatchUi.SLIDE_UP);
        return true;
    }
}

// Pause workout / Resume workout / Skip rest / Finish workout (rule 6).
class WorkoutMenuDelegate extends WatchUi.Menu2InputDelegate {
    private var _link as Link;

    function initialize(link as Link) {
        Menu2InputDelegate.initialize();
        _link = link;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId() as String;
        if (id.equals("finish")) {
            // Rule 7: ask first, with Finish and Keep going.
            var ask = new WatchUi.Menu2({ :title => Words.FINISH_ASK });
            ask.addItem(new WatchUi.MenuItem(Words.FINISH_YES, null, "yes", null));
            ask.addItem(new WatchUi.MenuItem(Words.FINISH_NO, null, "no", null));
            WatchUi.switchToView(ask, new FinishAskDelegate(_link), WatchUi.SLIDE_LEFT);
            return;
        }
        _link.send(id);
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}

class FinishAskDelegate extends WatchUi.Menu2InputDelegate {
    private var _link as Link;

    function initialize(link as Link) {
        Menu2InputDelegate.initialize();
        _link = link;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        if ((item.getId() as String).equals("yes")) {
            _link.send("finish");
        }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}
