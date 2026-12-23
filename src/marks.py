"""Marks and GPA. The new view and engine replace the old functions, so their old bodies leave the page."""
from src.patching import replace_function

GONE = """marksEffectiveWeight marksComponentContribution marksComponentEntered marksSubjectProgress deriveGradeFromMarks
marksNeededForGrade marksEffectiveGrade computeOverallCGPA marksPassFailVerdict marksGradeOptions marksChancesLeft marksAttemptKind
marksAttemptWord marksIsImprovable marksIsSettled marksRetakeLadder setPlannedRetake setSubjectDifficulty marksPlannedGrade
marksCalibrateCutoffs showCalibrateModal applyCalibration marksAllocateTargets marksBuildOpenRows marksPlanSemester marksPlanOverall
marksScenarioEligible marksScenarioGradeOf marksScenarioCompute toggleScenarioMode marksScenarioSet marksScenarioReset
marksScenarioPreset marksScenarioSave marksScenarioLoad marksScenarioDelete marksScenarioApply renderScenarioPanel marksCode
marksNextAction setOverallTarget togglePlanWithRetakes renameSemester deleteSemester setSemesterTarget addSubject deleteMarksSubject
toggleSubjectLocked updateChancesUsed updateSubjectCredits setManualGrade toggleReappear toggleSubjectExpand toggleReappearMode
updateComponent addComponent deleteComponent applyComponentPreset changeMarksThreshold editCutoffs previewImportMarks
applyImportMarks statusBadgeForSubject renderComponentEditor showGradeEditor""".split()
# Older code names these directly, so a definition stays until marks.js takes over.
KEPT = {
    'parseUMSMarks': ' return Study.marksRules.readPortal(subjects).courses; ',
    'loadMarksState': '', 'renderMarks': '', 'showAddSemesterModal': '', 'showImportMarksModal': '', 'toggleMarksSimpleMode': '',
    'computeSGPA': ' return null; ',
}


def swap(s, old, new):
    if s.count(old) != 1:
        raise ValueError(f'expected once, found {s.count(old)}: {old[:60]}')
    return s.replace(old, new)


def patch(s):
    for name in GONE:
        s = replace_function(s, name, '')
    for name, body in KEPT.items():
        s = replace_function(s, name, f'        function {name}({"subjects" if body else ""}) {{{body}}}')
    s = swap(s, "'D': 4, 'E': 0, 'F': 0 };", "'D': 4, 'E': 0, 'F': 0, 'G': 0, 'I': 0 };")
    s = swap(s, "'D', 'E', 'F', 'S'];", "'D', 'E', 'F', 'G', 'I', 'S'];")
    s = swap(s, "const MARKS_FAIL_GRADES = ['E', 'F'];", "const MARKS_FAIL_GRADES = ['E', 'F', 'G'];")
    s = swap(s, "{ 'O': 90, 'A+': 80, 'A': 65, 'B+': 59, 'B': 50, 'C': 40, 'D': 35 }", "{ 'O': 91, 'A+': 81, 'A': 71, 'B+': 61, 'B': 51, 'C': 46, 'D': 40 }")
    s = swap(s, "const MARKS_CUTOFFS_VERSION = 2; // bump when defaults change, to refresh saved copies", "const MARKS_CUTOFFS_VERSION = 3;")
    start = s.index('<div style="margin-top:14px;font-size:10px;color:var(--text-tertiary);text-align:center;line-height:1.7;">\n                    10-point scale')
    end = s.index('</div>', start)
    return s[:start] + '<div><span id="marksThresholdLabel"></span>' + s[end:]
