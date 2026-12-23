"""Schedule replaces two functions inside the v7 closure, one line of loading and the notification gate. Its other functions are assigned in schedule.js."""
from src.patching import replace_function

LOAD = '            const saved = localStorage.getItem(\'scheduleState_v4\');\n'
# Undoing the first block leaves days that storage no longer holds, so loading starts from empty days.
CLEAR = '''            Object.values(scheduleData).forEach((day) => { day.slots = []; });
            adjustments = {}; skippedSlots = {}; bufferChoices = {};
'''

# Reminders run whenever the browser allows them. Each switch is read when an alert is due, so one works without the others.
GATE = '''        function initializeNotifications() {
            stopNotificationChecks();
            notificationsEnabled = 'Notification' in window && Notification.permission === 'granted';
            if (notificationsEnabled) startNotificationChecks();
            updateNotificationUI();
        }'''
ASKED = '''                    if (settings.notifyBlockStart || settings.notifyBreaks) {
                        notificationsEnabled = true;
                        startNotificationChecks();
                    } else {
                        notificationsEnabled = false;
                    }
'''

def patch(s):
    # Tasks join blocks through Study.links, and each block row draws its own chips.
    s = replace_function(s, 'initSmartDnD', '            function initSmartDnD() {}')
    s = replace_function(s, 'v7DecoratePlannedBlocks', '            function v7DecoratePlannedBlocks() {}')
    s = replace_function(s, 'initializeNotifications', GATE)
    assert s.count(ASKED) == 1, 'requestNotificationPermission changed'
    s = s.replace(ASKED, '                    initializeNotifications();\n')
    start = s.index('function loadScheduleState()')
    at = s.index(LOAD, start)
    assert at - start < 60, 'loadScheduleState changed'
    return s[:at] + CLEAR + s[at:]
