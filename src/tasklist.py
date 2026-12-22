"""F03. The old list no longer draws or repeats tasks at load. src/tasklist.js does both."""
from src.patching import replace_function

SWAPS = {
    'renderTodos': 'function renderTodos() {}',
    # The new list reads weekday repeats, so the first pass waits for it.
    'processRecurringTodos': 'function processRecurringTodos() {}',
    'v7SetFilter': 'function v7SetFilter(name) { window.Study?.tasks?.filter(name); }',
    'v7ApplyFilter': 'function v7ApplyFilter() {}',
    'v7DecorateTodos': 'function v7DecorateTodos() {}',
    'injectSmartFilterBar': 'function injectSmartFilterBar() {}',
}


def patch(s):
    for name, body in SWAPS.items():
        s = replace_function(s, name, body)
    return s
