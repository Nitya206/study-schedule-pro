import re

def replace_function(s, name, body):
    """Swap one whole named function for `body`. The name has to appear exactly once."""
    found = list(re.finditer(r'(?m)^([ \t]*)(?:async )?function ' + re.escape(name) + r'\s*\(', s))
    if len(found) != 1:
        raise ValueError(f'{name}: expected one definition, found {len(found)}')
    start = found[0].start()
    end = function_end(s, found[0].end() - 1)
    return s[:start] + body.rstrip('\n') + s[end:]

def function_end(s, i):
    """Index after the closing brace of a function whose parameter list opens at i."""
    depth = 0
    stack = []
    last = ''
    while i < len(s):
        c = s[i]
        two = s[i:i + 2]
        if two == '//':
            i = s.index('\n', i)
            continue
        if two == '/*':
            i = s.index('*/', i) + 2
            continue
        if c in '\'"':
            i += 1
            while s[i] != c:
                i += 2 if s[i] == '\\' else 1
        elif c == '`' or (c == '}' and stack and stack[-1] == depth):
            if c == '}':
                stack.pop()
            i += 1
            while s[i] != '`':
                if s[i] == '\\':
                    i += 1
                elif s[i:i + 2] == '${':
                    stack.append(depth)
                    i += 1
                    break
                i += 1
        elif c == '/' and (last in '(,=:[!&|?{};>' or re.search(r'\breturn\s*$', s[max(0, i - 10):i])):
            i += 1
            inside = False
            while s[i] != '/' or inside:
                if s[i] == '\\':
                    i += 1
                elif s[i] == '[':
                    inside = True
                elif s[i] == ']':
                    inside = False
                i += 1
        elif c in '({[':
            depth += 1
        elif c in ')}]':
            depth -= 1
            if not depth and c == '}':
                return i + 1
        if not c.isspace():
            last = s[i]
        i += 1
    raise ValueError('unclosed function')
