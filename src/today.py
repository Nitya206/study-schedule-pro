"""F01. src/today.js draws Today. These older functions are private to the v7 and v8 scripts, so they forward to it."""
from src.patching import replace_function

SWAPS = {
    'v8Render': 'function v8Render() { window.Study?.home?.refresh(); }',
    'v8RenderProgress': 'function v8RenderProgress() { window.Study?.home?.refresh(); }',
    'renderSuggestNext': 'function renderSuggestNext() { window.Study?.home?.rank(); }',
    'v7StartSuggested': 'function v7StartSuggested() { window.Study?.home?.start(); }',
}


def patch(s):
    for name, body in SWAPS.items():
        s = replace_function(s, name, body)
    return s
