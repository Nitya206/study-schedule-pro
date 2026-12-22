"""Attendance. The new view replaces the old functions, so their old bodies leave the page."""
from src.patching import replace_function

GONE = """undoLastAttendance disableAllUndoButtons enableAllUndoButtons trackSubject ttShiftCheckInDate ttJumpToToday ttOpenMakeup
ttSaveMakeup ttMakeupClose ttMarkExtra ttAddClass ttEditRoom ttEditTime ttToggleEditor ttApplyOne attUsedUpcoming attAddResult
attReclassify ttFindHistory ttSyncDayLog ttEditRec ttSetRecordType ttMarkAllDuty ttStartPick ttSetChoice ttCancelPick ttMarkDay
ttUndoDay attScrollToOverall attScrollToSubject attSetRailActive renderSubjectRail syncSubjectWithUMS markPresent markAbsent
markDutyLeave attDutyPickerClose attOpenDutyPicker attAbsenceToDuty addFutureClasses removeFutureClasses moveSubject openArchiveHub
closeArchiveHub restoreDeletedSubject restoreSubject renderArchiveHub calculateMultiThresholdSkips
calculateClassesNeededForMilestones renderMilestoneSection""".split()
# Older code wraps or calls these while the page loads, so a definition stays until attendance.js takes over.
KEPT = """updateAttendancePreview renderAttendanceCheckIn renderTrackedSubjects ttRemoveClass ttRemoveMakeup attRemoveResult
deleteSubject deleteArchivedSubject archiveSubject""".split()


def patch(s):
    for name in GONE:
        s = replace_function(s, name, '')
    for name in KEPT:
        s = replace_function(s, name, f'        function {name}() {{}}')
    line = '        window.moveSubject = moveSubject;\n'
    if s.count(line) != 1:
        raise ValueError('moveSubject export: expected once')
    return s.replace(line, '')
