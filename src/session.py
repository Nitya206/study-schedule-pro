"""The live session in src/session.js owns every timer. These older functions sit where the script cannot replace them."""
from src.patching import replace_function


def patch(s):
    # Saved timers stay untouched until session.js converts them.
    s = replace_function(s, 'loadLobdellState', '''        function loadLobdellState() {
            window.Study?.session?.current();
        }''')
    s = replace_function(s, 'saveLobdellState', '''        function saveLobdellState() {
            window.Study?.session?.current();
        }''')
    s = replace_function(s, 'restoreActiveTimers', '''        function restoreActiveTimers() {
            window.Study?.session?.current();
        }''')
    s = replace_function(s, 'v8StartSession', '''            function v8StartSession(subject, minutes, quick = false) {
                const code = allocation[subject] ? subject : firstSubject();
                const usual = minutes == null || !quick && Number(minutes) === LOBDELL_STEPS[1].duration / 60;
                return window.Study.session.start({ subject: code, go: true, ...(usual ? {} : { minutes: Number(minutes) }) });
            }''')

    # Typing "distract" finds only Log Distraction.
    old = "title: 'Enter Focus Mode', desc: 'Distraction-free studying'"
    if s.count(old) != 1:
        raise ValueError('focus command: expected one')
    return s.replace(old, "title: 'Open Focus', desc: 'Full-screen timer'")
