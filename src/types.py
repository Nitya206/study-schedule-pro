"""Type contracts for the backup/recovery boundary, attached to the real app code."""
def patch(s):
    a=s.index('<script id="study-backup-and-recovery">')
    b=s.index('</script>',a)
    script=s[a:b]
    substitutions={
        'const object = value =>': '/** @param {unknown} value @returns {value is Record<string, unknown>} */\n    const object = value =>',
        'const records = value =>': '/** @param {unknown} value @returns {value is Record<string, unknown>[]} */\n    const records = value =>',
        'const optional = (value, validate) =>': '/** @param {unknown} value @param {(value: unknown) => boolean} validate */\n    const optional = (value, validate) =>',
        "const string = value =>": "/** @type {(value: unknown) => value is string} */\n    const string = value =>",
        "const validFields = (value, fields) =>": "/** @param {Record<string, unknown>} value @param {string[]} fields */\n    const validFields = (value, fields) =>",
        "function valid(key, raw) {": "/** @param {string} key @param {unknown} raw */\n    function valid(key, raw) {",
        "function snapshot() {": "/** @returns {StudyStorageRecords} */\n    function snapshot() {",
        "function recovery() {": "/** @returns {StudyRecoveryRecord[]} */\n    function recovery() {",
        "function payload() {": "/** @returns {StudyBackupPayload} */\n    function payload() {",
        "function download(data, name) {": "/** @param {StudyBackupPayload} data @param {string} name */\n    function download(data, name) {",
        "function legacy(data) {": "/** @param {Record<string, unknown>} data @returns {StudyStorageRecords} */\n    function legacy(data) {",
        "const result = {};\n        const put =": "/** @type {StudyStorageRecords} */\n        const result = {};\n        /** @param {string} key @param {unknown} value */\n        const put =",
        "const existing = key =>": "/** @param {string} key */\n        const existing = key =>",
        "Number(entry?.weeklyHours)": "Number(object(entry) ? entry.weeklyHours : 0)",
        "if (extra[field] !== undefined) result[field] = extra[field];": "if (string(extra[field])) result[field] = extra[field];",
        "function prepare(data) {": "/** @param {unknown} data @returns {StudyStorageRecords} */\n    function prepare(data) {",
        "let values;\n        if (data.format": "/** @type {StudyStorageRecords} */\n        let values;\n        if (data.format",
        "values = Object.fromEntries(keys.map(key => [key,data.storage[key]]));": "const stored = data.storage;\n            values = Object.fromEntries(keys.map(key => {\n                const raw = stored[key];\n                if (raw != null && !string(raw)) throw new Error('Invalid saved record: ' + key);\n                return [key,string(raw) ? raw : null];\n            }));",
        "['4.0','5.0',4,5].includes(data.version)": "['4.0','5.0',4,5].some(version => version === data.version)",
        "function apply(values) {": "/** @param {StudyStorageRecords} values */\n    function apply(values) {",
        "const file = input.files[0];": "const file = input.files?.[0];",
        "['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].includes(day)": "string(day) && ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].includes(day)",
        "catch (error) { showToast('Could not reset data: ' + error.message,'error'); }": "catch (error) { showToast('Could not reset data: ' + String(error instanceof Error ? error.message : error),'error'); }",
        "error.message,'error');": "(error instanceof Error ? error.message : String(error)),'error');",
    }
    for old,new in substitutions.items():
        if old not in script:
            raise ValueError('Missing backup typing anchor: '+old[:90])
        script=script.replace(old,new)
    # Treat parsed input as unknown until the relevant schema has validated it.
    script=script.replace("let value;\n        try { value = JSON.parse(raw); }",
        "/** @type {unknown} */\n        let value;\n        try { value = JSON.parse(raw); }")
    array_cases=['study_subjects_v1','study_sessions_v1','quickNotes_v1','customTemplates_v1']
    record_cases=['todosState_v4','scheduleState_v4','attendanceState_v1','marksState_v1','analyticsState_v4',
                  'studypro_v7_srs','studypro_v7_planned','sectionLayout_v1','v8_nav_prefs','distractions_v1']
    for key in array_cases+record_cases:
        prefix=f"case '{key}': return "
        guard="records(value) && " if key in array_cases else "object(value) && "
        script=script.replace(prefix,prefix+guard)
    script=script.replace('subject.code.trim() &&','!!subject.code.trim() &&')
    script=script.replace("!['__proto__','constructor','prototype'].includes(subject.code)","!['__proto__','constructor','prototype'].includes(String(subject.code))")
    script=script.replace("Object.values(value.allocation || {})","Object.values(object(value.allocation) ? value.allocation : {})")
    script=script.replace("Object.values(value.slotsByDay || {})","Object.values(object(value.slotsByDay) ? value.slotsByDay : {})")
    script=script.replace("Object.values(value.order || {})","Object.values(object(value.order) ? value.order : {})")
    script=script.replace("keys.includes(entry.key) && typeof entry.raw === 'string'","typeof entry.key === 'string' && keys.includes(entry.key) && typeof entry.raw === 'string'")
    script=script.replace("if (!object(data.storage) || !keys.every(key => newer.includes(key) || Object.hasOwn(data.storage,key)))","const candidate = data.storage;\n            if (!object(candidate) || !keys.every(key => newer.includes(key) || Object.hasOwn(candidate,key)))")
    script=script.replace("const stored = data.storage;","const stored = candidate;")
    return s[:a]+script+s[b:]
