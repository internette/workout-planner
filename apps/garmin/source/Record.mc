// Records a lifting workout as a Strength activity, so the watch measures its heart rate and calories for the sealed
// screen, and the activity reaches Garmin Connect and then Health Connect (watch-app spec, rules 7 and 10). Rides and
// runs record nothing: the watch's own activities do that (rule 8).
import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Lang;

class Record {
    private var _session as ActivityRecording.Session?;
    // The sealed screen's numbers, kept once the workout is finished (0 when nothing was recorded).
    var avgHr as Number = 0;
    var calories as Number = 0;

    function initialize() {
    }

    function start() as Void {
        if (_session != null || !(Toybox has :ActivityRecording)) {
            return;
        }
        avgHr = 0;
        calories = 0;
        var s = ActivityRecording.createSession({
            :name => "Moonshot",
            :sport => Activity.SPORT_TRAINING,
            :subSport => Activity.SUB_SPORT_STRENGTH_TRAINING
        });
        s.start();
        _session = s;
    }

    // Finished on the phone or the watch: keep the numbers for the sealed screen, then save.
    function finish() as Void {
        if (_session == null) {
            return;
        }
        var info = Activity.getActivityInfo();
        if (info != null) {
            avgHr = info.averageHeartRate != null ? info.averageHeartRate as Number : 0;
            calories = info.calories != null ? info.calories as Number : 0;
        }
        save();
    }

    function save() as Void {
        var s = _session;
        if (s == null) {
            return;
        }
        if (s.isRecording()) {
            s.stop();
        }
        s.save();
        _session = null;
    }
}
