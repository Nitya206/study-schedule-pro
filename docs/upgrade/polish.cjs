// Measures the rendered app for the micro polish pass.
// node polish.cjs <out-dir>. Opens every page plus a form, a confirm and a menu at 390, 820 and 1440 px in both themes.
// Writes <out>/raw.json (every measured control) and <out>/summary.md (variants, mismatches, misalignments, small targets, clipping).
// STUDY_FILE picks the build. PAGES=today,exams limits the pages. WIDTHS=390 limits the widths.
const fs = require('fs'), path = require('path')
const { seeded, visit, pages, chromium } = require('./polish/seed.cjs')
const out = process.argv[2] || 'polish/run'
const widths = (process.env.WIDTHS || '390,820,1440').split(',').map(Number)
const names = (process.env.PAGES || Object.keys(pages).join(',')).split(',')
fs.mkdirSync(out, { recursive: true })

// Runs in the page. Returns one record per visible control, plus alignment, target, clip and inventory findings.
function measure(screen) {
  // The fake clock freezes CSS animations, so finish them before reading what the user sees.
  for (const an of document.getAnimations()) try { an.finish() } catch {}
  const kinds = [
    ['button.primary', '.fx-btn.primary,.st-btn.primary'],
    ['button.danger', '.fx-btn.danger,.st-btn.danger'],
    ['button.icon', '.fx-btn.only,.st-close'],
    ['button.quiet', '.fx-btn.quiet:not(.only)'],
    ['button.small', '.fx-btn.small:not(.only):not(.primary):not(.quiet):not(.danger)'],
    ['button.default', '.fx-btn:not(.primary):not(.quiet):not(.only):not(.danger):not(.small),.st-btn:not(.primary):not(.danger)'],
    ['segment', '.fx-seg button'],
    ['field', 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=file]):not([type=color]),select,textarea'],
    ['checkbox', 'input[type=checkbox],input[type=radio],[role=switch]'],
    ['badge', '.fx-badge'],
    ['chip', '.st-chip,.st-fact,.st-offer'],
    ['row', '.fx-row'],
    ['panel', '.fx-panel'],
    ['menuitem', '.st-menu button'],
    ['dialog', '.st-dialog[open]'],
    ['popover', '.st-popover'],
    ['nav', '#v8Nav [data-tab],#v8SubNav [data-sub]'],
    ['other-button', 'button']
  ]
  const seen = new Set(), rows = [], vw = innerWidth
  const visible = el => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && +s.opacity > 0.02 && !el.closest('[hidden],[inert]:not(dialog)') }
  const sel = el => { const p = []; let n = el; for (let i = 0; n && i < 4 && n !== document.body; i++, n = n.parentElement) { let s = n.tagName.toLowerCase(); if (n.id) { s += '#' + n.id; p.unshift(s); break } const c = [...n.classList].filter(c => !/^(on|is-|active)/.test(c)).slice(0, 2); if (c.length) s += '.' + c.join('.'); p.unshift(s) } const f = el.closest('[data-feature]')?.dataset.feature; return (f ? '[' + f + '] ' : el.closest('dialog') ? '[dialog] ' : '') + p.join('>') }
  const txt = el => (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)
  const round = n => Math.round(n * 10) / 10
  for (const [kind, q] of kinds) for (const el of document.querySelectorAll(q)) {
    if (seen.has(el) || !visible(el)) continue
    seen.add(el)
    const r = el.getBoundingClientRect(), s = getComputedStyle(el)
    const icons = [...el.querySelectorAll(':scope svg')].filter(visible).map(i => { const b = i.getBoundingClientRect(); return round(b.width) + 'x' + round(b.height) })
    rows.push({ screen, kind, sel: sel(el), text: txt(el), h: round(r.height), w: round(r.width), radius: s.borderTopLeftRadius, pad: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '), font: s.fontSize, weight: s.fontWeight, line: s.lineHeight, border: s.borderTopWidth + ' ' + s.borderTopStyle, shadow: s.boxShadow === 'none' ? '' : s.boxShadow.slice(0, 80), bg: s.backgroundColor, color: s.color, icons: icons.join(','), num: s.fontVariantNumeric, transition: s.transitionDuration })
  }
  // Icon and label centres, and icon centring in icon-only buttons.
  const align = []
  for (const el of document.querySelectorAll('button,a,[role=button],.fx-badge,.st-chip')) {
    if (!visible(el)) continue
    const svg = [...el.querySelectorAll(':scope > svg, :scope > span > svg, :scope > i > svg')].find(visible)
    if (!svg) continue
    const sb = svg.getBoundingClientRect(), eb = el.getBoundingClientRect(), sy = sb.top + sb.height / 2
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = []
    for (let t; (t = walker.nextNode());) if (t.textContent.trim() && !svg.contains(t)) texts.push(t)
    if (texts.length) {
      const range = document.createRange(); range.selectNodeContents(texts[0]); const lines = [...range.getClientRects()]
      if (!lines.length) continue
      const ty = lines[0].top + lines[0].height / 2, d = Math.abs(sy - ty)
      if (d > 1) align.push({ screen, sel: sel(el), text: txt(el), what: 'icon vs label', off: round(sy - ty) })
    } else {
      const dx = (sb.left + sb.width / 2) - (eb.left + eb.width / 2), dy = sy - (eb.top + eb.height / 2)
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) align.push({ screen, sel: sel(el), text: txt(el), what: 'icon in box', off: round(dx) + ',' + round(dy) })
      if (Math.abs(eb.width - eb.height) > 1 && el.matches('.fx-btn.only,.st-close')) align.push({ screen, sel: sel(el), text: txt(el), what: 'not square', off: round(eb.width) + 'x' + round(eb.height) })
    }
  }
  // Touch targets under 44 px on phones.
  const small = []
  if (vw <= 400) for (const el of document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[data-edit]')) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.height < 44 || r.width < 44) small.push({ screen, sel: sel(el), text: txt(el), size: round(r.width) + 'x' + round(r.height) })
  }
  // Clipped text, wrapped single-line controls and horizontal overflow.
  const clip = []
  if (document.documentElement.scrollWidth > vw + 1) clip.push({ screen, sel: 'html', what: 'page scrolls sideways', by: document.documentElement.scrollWidth - vw })
  for (const el of document.querySelectorAll('[data-feature] *, dialog[open] *, .st-popover *')) {
    if (!el.childNodes.length || !visible(el)) continue
    const s = getComputedStyle(el), r = el.getBoundingClientRect()
    if (r.right > vw + 1 && s.position !== 'fixed' && !el.closest('[data-scroll],.fx-seg,[style*=overflow]')) { let p = el.parentElement, scroller = false; while (p) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') { scroller = true; break } p = p.parentElement } if (!scroller) clip.push({ screen, sel: sel(el), text: txt(el), what: 'past right edge', by: round(r.right - vw) }) }
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    if (own && /hidden|clip/.test(s.overflowX + s.overflow) && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis') clip.push({ screen, sel: sel(el), text: txt(el), what: 'text cut off', by: el.scrollWidth - el.clientWidth })
  }
  for (const el of document.querySelectorAll('.fx-btn,.st-btn,.fx-seg button,.fx-badge,.st-chip button,.st-fact')) {
    if (!visible(el)) continue
    const range = document.createRange(); range.selectNodeContents(el)
    const tops = new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top)))
    if (tops.size > 1) clip.push({ screen, sel: sel(el), text: txt(el), what: 'label wraps', by: tops.size })
  }
  // Neighbouring edges that miss each other by 1 to 3 px, among panels, heads and direct children of a feature.
  const edges = []
  for (const host of document.querySelectorAll('[data-feature]')) {
    const items = [...host.querySelectorAll(':scope > *, .fx-panel, .fx-panel > header, .fx-head, .fx-list')].filter(visible).map(el => ({ el, r: el.getBoundingClientRect() }))
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j]
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      const near = Math.abs(a.r.top - b.r.bottom) < 40 || Math.abs(b.r.top - a.r.bottom) < 40
      if (!near) continue
      for (const [name, x, y] of [['left', a.r.left, b.r.left], ['right', a.r.right, b.r.right]]) { const d = Math.abs(x - y); if (d >= 0.9 && d <= 3.1) edges.push({ screen, a: sel(a.el), b: sel(b.el), edge: name, off: round(d) }) }
    }
  }
  // Rendered style inventory over every visible element.
  const inv = { radius: {}, font: {}, shadow: {}, transition: {} }
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue
    const s = getComputedStyle(el), add = (k, v) => { if (v && v !== '0px' && v !== 'none' && v !== '0s') inv[k][v] = (inv[k][v] || 0) + 1 }
    add('radius', s.borderTopLeftRadius); if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) add('font', s.fontSize + ' ' + s.fontWeight); add('shadow', s.boxShadow); add('transition', s.transitionDuration + ' ' + s.transitionTimingFunction.slice(0, 40))
  }
  return { rows, align, small, clip, edges, inv }
}

// Opens the shared form, confirm and menu so their parts are measured too.
async function overlays(page) {
  await page.evaluate(() => { Study.ui.form({ title: 'Polish sample form', body: 'Every field kind the app uses.', fields: [{ name: 'a', label: 'Name', required: true }, { name: 'b', label: 'Date', type: 'date' }, { name: 'c', label: 'Time', type: 'time' }, { name: 'd', label: 'Minutes', type: 'number', hint: 'From 5 to 240' }, { name: 'e', label: 'Subject', type: 'select', options: [{ value: 'x', label: 'CSE205' }] }, { name: 'f', label: 'Remind me', type: 'checkbox' }, { name: 'g', label: 'Notes', type: 'textarea' }] }) })
  await page.clock.runFor(400)
}

;(async () => {
  const browser = await chromium.launch(), all = { rows: [], align: [], small: [], clip: [], edges: [], inv: {} }
  const merge = (r, key) => { for (const k of ['rows', 'align', 'small', 'clip', 'edges']) all[k].push(...r[k]); all.inv[key] = r.inv }
  try {
    for (const width of widths) await Promise.all(['dark', 'light'].map(async theme => {
      const page = await seeded(browser, width, theme)
      for (const name of names) {
        const screen = name + '@' + width + '-' + theme
        try { await visit(page, name); merge(await page.evaluate(measure, screen), screen) } catch (e) { console.log('SKIP', screen, e.message.split('\n')[0]) }
      }
      try {
        await visit(page, 'exams'); await overlays(page)
        merge(await page.evaluate(measure, 'form@' + width + '-' + theme), 'form@' + width + '-' + theme)
        await page.keyboard.press('Escape'); await page.clock.runFor(300)
        await page.evaluate(() => { Study.ui.confirm({ title: 'Delete this exam?', body: 'Its topics and links go too. You can undo this.', action: 'Delete exam', danger: true }) })
        await page.clock.runFor(400); merge(await page.evaluate(measure, 'confirm@' + width + '-' + theme), 'confirm@' + width + '-' + theme)
        await page.keyboard.press('Escape'); await page.clock.runFor(300)
        await page.evaluate(() => { const a = document.querySelector('[data-feature] .fx-btn'); Study.ui.menu(a, [{ label: 'Edit', run() {} }, { label: 'Move to tomorrow', detail: 'Keeps its topics', run() {} }, { label: 'Delete', danger: true, run() {} }]) })
        await page.clock.runFor(400); merge(await page.evaluate(measure, 'menu@' + width + '-' + theme), 'menu@' + width + '-' + theme)
        await page.keyboard.press('Escape')
      } catch (e) { console.log('SKIP overlays', width, theme, e.message.split('\n')[0]) }
      await page.context().close()
    }))
  } finally { await browser.close() }
  fs.writeFileSync(path.join(out, 'raw.json'), JSON.stringify(all))
  fs.writeFileSync(path.join(out, 'summary.md'), summarise(all))
  console.log('controls', all.rows.length, 'misaligned', all.align.length, 'small targets', all.small.length, 'clipped', all.clip.length, 'edge misses', all.edges.length)
})()

// Groups the findings into a readable report.
function summarise(all) {
  const L = ['# Polish measurement', '', 'Controls measured: ' + all.rows.length, '']
  const props = ['h', 'radius', 'pad', 'font', 'weight', 'icons', 'border']
  const byKind = {}
  for (const r of all.rows) (byKind[r.kind] ||= []).push(r)
  L.push('## Variants per control kind', '', 'Each line is one distinct value, its count, and up to three places it appears. Height is grouped by viewport class (phone 390, wide 820/1440).', '')
  for (const [kind, list] of Object.entries(byKind)) {
    L.push('### ' + kind + ' (' + list.length + ')')
    for (const p of props) {
      const groups = {}
      for (const r of list) { const cls = r.screen.includes('@390') ? 'phone' : 'wide'; const v = (p === 'h' ? cls + ' ' : '') + (r[p] || '-'); (groups[v] ||= []).push(r) }
      const entries = Object.entries(groups).sort((a, b) => b[1].length - a[1].length)
      if (entries.length < 2 && p !== 'h') continue
      L.push('- **' + p + '** ' + entries.length + ' values: ' + entries.slice(0, 12).map(([v, rs]) => '`' + v + '` ×' + rs.length + (entries.length > 1 && rs.length < list.length / 4 ? ' (' + [...new Set(rs.map(r => r.sel))].slice(0, 3).join('; ') + ')' : '')).join(', '))
    }
    L.push('')
  }
  const uniq = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, { ...x, screens: [] }); m.get(k).screens.push(x.screen) } return [...m.values()] }
  const table = (title, list, cols) => { L.push('## ' + title + ' (' + list.length + ' distinct)', '', '| ' + cols.join(' | ') + ' | screens |', '|' + cols.map(() => '---').join('|') + '|---|'); for (const x of list.slice(0, 150)) L.push('| ' + cols.map(c => String(x[c] ?? '').replace(/\|/g, '/')).join(' | ') + ' | ' + [...new Set(x.screens.map(s => s.split('@')[0]))].join(', ') + ' (' + x.screens.length + ') |'); L.push('') }
  table('Icons and labels more than 1 px apart', uniq(all.align, x => x.sel + x.what), ['sel', 'text', 'what', 'off'])
  table('Touch targets under 44 px at 390', uniq(all.small, x => x.sel), ['sel', 'text', 'size'])
  table('Clipping, wrapping and overflow', uniq(all.clip, x => x.sel + x.what), ['sel', 'text', 'what', 'by'])
  table('Edges that miss by 1 to 3 px', uniq(all.edges, x => x.a + x.b + x.edge), ['a', 'b', 'edge', 'off'])
  const totals = { radius: {}, font: {}, shadow: {}, transition: {} }
  for (const inv of Object.values(all.inv)) for (const k in totals) for (const [v, n] of Object.entries(inv[k])) totals[k][v] = (totals[k][v] || 0) + n
  L.push('## Rendered style inventory', '')
  for (const [k, m] of Object.entries(totals)) { const e = Object.entries(m).sort((a, b) => b[1] - a[1]); L.push('- **' + k + '** ' + e.length + ' distinct: ' + e.slice(0, 20).map(([v, n]) => '`' + v + '` ×' + n).join(', ')) }
  return L.join('\n') + '\n'
}
