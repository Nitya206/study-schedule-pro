"""F09. The v7 panel renderers live in a closure, so they are swapped here to forward to the new page."""
from src.patching import replace_function


def patch(s):
    for name in ('renderSuggestList', 'renderSubjectHealth', 'renderDeadlines', 'renderHeatmap', 'renderStreakAndQuality'):
        s = replace_function(s, name, '            function %s() { window.f09Redraw?.() }' % name)
    health = '''            function healthFor(subject) { return window.healthFor?.(subject) ?? null }'''
    s = replace_function(s, 'healthFor', health)
    return s
