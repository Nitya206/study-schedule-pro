"""Points the navigation, palette, capture and shortcut code at src/finder.js, which loads last."""
from src.patching import replace_function

FORWARD = {
    'describeParse': ('p', "return window['f12'].describe(p)"),
    'executeCapture': ('p', "return window['f12'].execute(p)"),
    'handleDeepLink': ('event', "return window['f12'].link(event)"),
    'renderSubNav': ('tab', "return window['f12'].strip(tab)"),
    'upgradeCommandPalette': ('', "window.v7Commands = window['f12']?.studyCommands()"),
    'initializeKeyboardShortcuts': ('', "window['f12']?.keys()"),
}

EXPOSE = """v8LoadNavPrefs();
            window.v8Nav = { config: TAB_CONFIG, get prefs() { return v8NavPrefs; }, load: v8LoadNavPrefs, save: v8SaveNavPrefs,
                ordered: v8OrderedSubs, tabOf: v8TabOfSub, first: v8FirstEnabled };
            window.syncLayoutNav"""

OVERLAY = """<dialog class="command-overlay" id="commandOverlay" aria-label="Search study">
        <div class="command-palette">
            <div class="command-input-wrapper">
                <input type="text" class="command-input" id="commandInput" placeholder="Search, run or add anything" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
            </div>
            <div class="command-results" id="commandResults"></div>
            <div class="command-footer"></div>
        </div>
    </dialog>"""


def cut(s, start, end, body=''):
    """Swap the text from start up to end. Both anchors have to appear once."""
    if s.count(start) != 1:
        raise ValueError(f'{start[:60]!r}: expected once, found {s.count(start)}')
    a = s.index(start)
    return s[:a] + body + s[s.index(end, a):]


def patch(s):
    for name, (args, body) in FORWARD.items():
        s = replace_function(s, name, f'            function {name}({args}) {{ {body}; }}')

    s = cut(s, '<div class="command-overlay" id="commandOverlay"', '\n\n    <!-- Main App Container -->', OVERLAY)
    s = cut(s, '// Command palette keyboard nav\n', '// --- Todo Badge Counter ---')
    s = cut(s, "// Wire capture input\n", '// Expose all boot-scoped functions globally', "window['f12'].wire();\n\n                ")
    s = cut(s, 'v8LoadNavPrefs();\n            window.syncLayoutNav', ' = state=>{', EXPOSE)
    return s
