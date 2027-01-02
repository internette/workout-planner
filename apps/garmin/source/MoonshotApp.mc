// The Moonshot watch app: it shows the workout open on the phone app and sends its button presses back
// (watch-app spec). The phone keeps the workout; this keeps only the last screen the phone sent.
import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.Sensor;
import Toybox.Timer;
import Toybox.WatchUi;

class MoonshotApp extends Application.AppBase {
    var link as Link;
    private var _timer as Timer.Timer?;

    function initialize() {
        AppBase.initialize();
        link = new Link();
    }

    function onStart(state as Dictionary?) as Void {
        if (Communications has :registerForPhoneAppMessages) {
            Communications.registerForPhoneAppMessages(method(:onPhone));
        }
        // Heart rate for the set screen, also when nothing is being recorded (rides and runs, rule 8).
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
        // Tells the phone the app is open, so it sends the screen again (useWatchLink on the phone).
        link.hello();
        var t = new Timer.Timer();
        t.start(method(:onTick), 1000, true);
        _timer = t;
    }

    function onStop(state as Dictionary?) as Void {
        var t = _timer;
        if (t != null) {
            t.stop();
        }
        // Closing with BACK keeps what was recorded so far (rule 10).
        link.record.save();
    }

    function getInitialView() as [WatchUi.Views] or [WatchUi.Views, WatchUi.InputDelegates] {
        return [new FaceView(link), new FaceDelegate(link)];
    }

    function onPhone(msg as Communications.PhoneAppMessage) as Void {
        link.take(msg.data);
        WatchUi.requestUpdate();
    }

    // Once a second: count the rest and the clock down on the watch's own (rule 4), buzz once when a rest ends
    // (rule 5), and notice the phone going out of reach (rule 9).
    function onTick() as Void {
        link.tick();
        WatchUi.requestUpdate();
    }
}
