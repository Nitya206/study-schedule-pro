"""Schedule replaces two functions inside the v7 closure and one line of loading. Its other functions are assigned in schedule.js."""
from src.patching import replace_function

LOAD = '            const saved = localStorage.getItem(\'scheduleState_v4\');\n'
# Undoing the first block leaves days that storage no longer holds, so loading starts from empty days.
CLEAR = '''            Object.values(scheduleData).forEach((day) => { day.slots = []; });
            adjustments = {}; skippedSlots = {}; bufferChoices = {};
'''

def patch(s):
    # Tasks join blocks through Study.links, and each block row draws its own chips.
    s = replace_function(s, 'initSmartDnD', '            function initSmartDnD() {}')
    s = replace_function(s, 'v7DecoratePlannedBlocks', '            function v7DecoratePlannedBlocks() {}')
    start = s.index('function loadScheduleState()')
    at = s.index(LOAD, start)
    assert at - start < 60, 'loadScheduleState changed'
    return s[:at] + CLEAR + s[at:]
