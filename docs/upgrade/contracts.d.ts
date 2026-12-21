/** Stored localStorage values are raw serialized strings; null denotes absence. */
type StudyStorageRecords = Record<string, string | null>;

interface StudyRecoveryRecord {
    key: string;
    raw: string;
    at?: string;
}
interface StudyBackupPayload {
    format: 'study-schedule-pro';
    version: 6;
    exported: string;
    storage: StudyStorageRecords;
    recovery: StudyRecoveryRecord[];
}
interface StudyBackupAPI {
    payload(): StudyBackupPayload;
    prepare(data: unknown): StudyStorageRecords;
    apply(values: StudyStorageRecords): void;
}
declare var studyKeys: readonly string[];
declare var studyBackup: StudyBackupAPI;
declare function validateStudyStorage(changed?: readonly string[]): string[];
declare function studyExportData(): void;
declare function studyImportData(): void;
declare function studyClearAllData(): void;
interface Window {
    studyKeys: readonly string[];
    studyBackup: StudyBackupAPI;
    validateStudyStorage: typeof validateStudyStorage;
    studyExportData: typeof studyExportData;
    studyImportData: typeof studyImportData;
    studyClearAllData: typeof studyClearAllData;
}

/** API exported by the existing day-parts.js companion script. */
interface DayPart { id: string; name: string; icon: string; from: number; to: number }
interface DayPartsAPI {
    ids: string[];
    list(): DayPart[];
    get(id: string, parts?: Record<string, Partial<DayPart>>): DayPart | null;
    range(part: string | DayPart): string;
    label(id: string, withRange?: boolean): string;
    rank(id: string): number;
    optionsHTML(selected?: string, anyLabel?: string | null, withExact?: boolean): string;
    fill(root?: ParentNode, onlyNew?: boolean): void;
}
declare var DayParts: DayPartsAPI;

/** Global entry points published by the classic app's two routing closures. */
type MainSection = string;
interface StudyNavState {
    _currentTab: string;
    _currentSub: Record<string, string>;
    _currentTop: string | null;
    _activeSubject: string | null;
}
interface StudyScheduleBlock {
    time?: string;
    activity?: string;
    subject?: string;
    end?: string;
    start?: string;
    type?: string;
}
interface StudyCard {
    id: string;
    front: string;
    back: string;
    due: number;
    interval: number;
    ef: number;
    reps: number;
    lapses: number;
}
interface StudyReviewState {
    srs: Record<string, Record<string, StudyCard>>;
}
interface StudyCommand {
    id: string;
    title: string;
    icon: string;
    desc: string;
    run(): void;
}
declare var v8: StudyNavState;
declare var v7: StudyReviewState;
declare function v8GoTo(tab: MainSection): void;
declare function v8GoSub(subId: string): void;
declare function v8GoToSub(tab: MainSection, sub?: string): void;
declare function v8StartNow(): void;
declare function v8RunCapture(): void;
declare function v8NavEnable(subId: string): void;
declare function v8Render(): void;
declare function v8RenderProgress(): void;
declare function getCurrentBlock(): StudyScheduleBlock | null;
declare function getNextBlock(): StudyScheduleBlock | null;
declare function v7OpenReviewQueue(): void;
interface Window {
    DayParts: DayPartsAPI;
    v8: StudyNavState;
    v7: StudyReviewState;
    v8GoTo: typeof v8GoTo;
    v8GoSub: typeof v8GoSub;
    v8GoToSub: typeof v8GoToSub;
    v8StartNow: typeof v8StartNow;
    v8RunCapture: typeof v8RunCapture;
    v8NavEnable: typeof v8NavEnable;
    v8Render: typeof v8Render;
    v8RenderProgress: typeof v8RenderProgress;
    getCurrentBlock: typeof getCurrentBlock;
    getNextBlock: typeof getNextBlock;
    v7OpenReviewQueue: typeof v7OpenReviewQueue;
    v8NavDisable(subId: string): void;
    v8NavMove(subId: string, dir: number): void;
    v8PickDifferent(): void;
    v8Quick25(): void;
    v8FreeFlow(): void;
    v8OpenSchedule(): void;
    v8OpenReviews(): void;
    getDueCardsCount(): number;
    getTodoSummary(): { open: number; top: string; urgent: number };
    v7AddDeadline(): void;
    v7DeleteDeadline(id: string): void;
    v7StartSuggested(): void;
    v7StartSubject(subject: string): void;
    v7Refresh(): void;
    v7OpenDeck(subject: string): void;
    v7ShowAddCard(subject: string): void;
    v7SaveCard(subject: string): void;
    createSRSCard(subject: string, front: string, back: string): boolean;
    v7DeleteCard(subject: string, id: string): void;
    v7StartReviewDeck(subject: string): void;
    v7FlipCard(): void;
    v7RateCard(rating: number): void;
    v7CloseSRS(): void;
    v7SetFilter(name: string): void;
    v7Commands: StudyCommand[];
    _lobdellOrigSteps: { s: number; p: number; b: number } | null;
    _v8SettingsReady: boolean;
    manualSubject: string | null;
    __examTick: number;
    minSessionResolve: (stop: boolean) => void;
    MSStream?: unknown;
    webkitAudioContext?: typeof AudioContext;
    TRACKERS_SYNC_RERENDER(keys?: string[]): void;
}
declare function v7OpenDeck(deck:string): void;
declare function v7ShowAddCard(deck:string): void;
type StudyLayout = { order: string[], hidden: string[] }
interface Window {
    syncLayoutNav(state: StudyLayout): void;
    refreshStudyInsights(): void;
    BudgetCore?: { settlePlan(budget: object, id: string | number, options: object): unknown };
    Chart?: new (context: CanvasRenderingContext2D | HTMLCanvasElement, config: object) => { update(): void; destroy(): void };
}
interface Document {
    getElementById(key: `dailyGoal_${number}` | `newSubjName-${string}` | `newSubjCredits-${string}`): HTMLInputElement | null;
    getElementById(key: `newSubjPreset-${string}`): HTMLSelectElement | null;
}

/** Concrete selectors emitted by the planner templates and the built-in dialogs. */
interface ParentNode {
    querySelectorAll(selector: '#subjectsEditor input[aria-label="Subject name"]' | '#settingsSection input[type=number]:not(#subjectsEditor *)'): NodeListOf<HTMLInputElement>;
    querySelectorAll(selector: '.skip-link'): NodeListOf<HTMLAnchorElement>;
    querySelectorAll(selector: '#todoMultiSubjectChips .subject-switch-btn.active' | '.quick-nav-btn' | '.hn-injected,.tsync-navdot,.tpush-navbell' | '#attSubjectRail .att-rail-item' | '.v8-nav-item' | '.srs-pile'): NodeListOf<HTMLButtonElement>;
    querySelectorAll(selector: '.command-item' | '#todoList .todo-item[data-todo-id]' | '.todo-item' | '#smartFilterBar .smart-filter-chip' | '[data-jumpto]' | '[data-symbol]'): NodeListOf<HTMLElement>;
    querySelector(selector: '.edit-slot-start' | '.edit-slot-end' | '.edit-slot-activity' | '.edit-slot-skippable' | '.edit-slot-overnight' | '.edit-slot-adjustable' | '#addExamModal input[type=text]'): HTMLInputElement | null;
    querySelector(selector: '.edit-slot-type'): HTMLSelectElement | null;
    querySelector(selector: '.section-content' | '.srs-card' | '.pull-refresh-spinner' | '.todo-item:hover, .todo-item:focus-within' | 'input,button' | '.active' | `.nav-item[data-section="${string}"]`): HTMLElement | null;
    querySelector(selector: '#srsDeckList button' | '#srsModalBody button:not(:disabled)' | '#v8Nav .active' | '#shortTaskKeep' | '#shortTaskStop' | '.auth-modal-close' | '[onclick="pauseTimer()"]' | '[onclick="resumeTimer()"]' | '[onclick*="exportData"]'): HTMLButtonElement | null;
    querySelector(selector: 'meta[name=theme-color]'): HTMLMetaElement | null;
}
interface Element {
    closest(selector: '.todo-item' | '[data-slot-key], .time-slot, .schedule-block'): HTMLElement | null;
}
