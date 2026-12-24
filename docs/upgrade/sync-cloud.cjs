// A made-up sync server for the checks. It answers the same REST calls as Supabase
// and keeps its rows in memory. Nothing here reaches a real account.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../outputs');
const HOST = 'https://cloud.test', USER = '00000000-0000-4000-8000-000000000001';
const CODE = Buffer.from(JSON.stringify({ e: 'made-up@example.test', p: 'made-up' })).toString('base64');

// The part of supabase-js that the engine uses, with the same request format.
const SDK = `
class Query{
 constructor(t){this.t=t;this.m='GET';this.p=new URLSearchParams();this.h={}}
 select(c){this.p.set('select',c);if(this.m!=='GET')this.back=true;return this}
 update(b){this.m='PATCH';this.b=b;return this}
 upsert(b,o={}){this.m='POST';this.b=b;if(o.onConflict)this.p.set('on_conflict',o.onConflict);this.res=o.ignoreDuplicates?'ignore-duplicates':'merge-duplicates';return this}
 eq(c,v){this.p.append(c,'eq.'+v);return this}
 gt(c,v){this.p.append(c,'gt.'+v);return this}
 gte(c,v){this.p.append(c,'gte.'+v);return this}
 in(c,l){this.p.append(c,'in.('+l.map(x=>/[,()]/.test(x)?'"'+x+'"':x).join(',')+')');return this}
 order(c,o={}){this.p.set('order',c+(o.ascending===false?'.desc':'.asc'));return this}
 range(a,b){this.p.set('offset',a);this.p.set('limit',b-a+1);return this}
 abortSignal(s){this.s=s;return this}
 async run(){try{const r=await fetch('${HOST}/rest/v1/'+this.t+'?'+this.p,{method:this.m,signal:this.s,headers:{'content-type':'application/json',prefer:[this.res&&'resolution='+this.res,this.back&&'return=representation'].filter(Boolean).join(',')},body:this.b&&JSON.stringify(this.b)});const d=await r.json();return r.ok?{data:d,error:null}:{data:null,error:d}}catch(e){return{data:null,error:{message:e.message}}}}
 then(a,b){return this.run().then(a,b)}
}
export function createClient(){
 const user={id:'${USER}',email:'made-up@example.test'};let hear=null
 window.__cloudEvent=row=>hear&&hear({eventType:'UPDATE',new:row,old:{}})
 return{auth:{getSession:async()=>({data:{session:null}}),signInWithPassword:async()=>({data:{user},error:null}),signOut:async()=>({error:null})},
  realtime:{setAuth(){}},from:t=>new Query(t),removeChannel(){hear=null},
  channel(){const c={on(_,__,fn){c.fn=fn;return c},subscribe(cb){hear=c.fn;setTimeout(()=>cb('SUBSCRIBED'),20);return c}};return c}}
}`;

// One cloud shared by every device of a test.
function cloud() {
    const rows = new Map(), pages = new Set(), log = [];
    let tick = Date.now() * 1000;
    // Times carry microseconds, as in Postgres, and come from the server.
    const now = () => { tick = Math.max(tick + 7, Date.now() * 1000 + 3); return new Date(Math.floor(tick / 1000)).toISOString().replace('Z', String(tick % 1000).padStart(3, '0') + '+00:00'); };
    const micro = t => { const f = (/\.(\d+)/.exec(t) || [])[1] || ''; return Math.floor(Date.parse(t) / 1000) * 1e6 + +(f + '000000').slice(0, 6); };
    const me = {
        rows, log, live: true, down: false, delay: 0,
        put(k, v, device = 'other') { const row = { user_id: USER, k, v: v === null || typeof v === 'string' ? v : JSON.stringify(v), device, updated_at: now() }; rows.set(k, row); me.tell(row); return row; },
        get: k => rows.has(k) && rows.get(k).v !== null ? JSON.parse(rows.get(k).v) : null,
        tell(row) { if (me.live) for (const p of pages) if (!p.isClosed()) for (const f of p.frames()) f.evaluate(r => window.__cloudEvent?.(r), row).catch(() => {}); },
        bytes: () => log.reduce((n, x) => n + x.bytes, 0),
        async answer(route) {
            const q = route.request(), u = new URL(q.url()), m = q.method(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
            if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
            if (me.delay) await new Promise(r => setTimeout(r, me.delay));
            if (me.down) return route.abort();
            const list = s => s.slice(4, -1).match(/"[^"]*"|[^,]+/g)?.map(x => x.replace(/^"|"$/g, '')) || [];
            const fits = row => [...u.searchParams].every(([c, f]) => {
                if (['select', 'on_conflict', 'order', 'offset', 'limit'].includes(c)) return true;
                const v = c === 'updated_at' ? micro(row[c]) : row[c], w = x => c === 'updated_at' ? micro(x) : x;
                return f.startsWith('eq.') ? v === w(f.slice(3)) : f.startsWith('gte.') ? v >= w(f.slice(4)) : f.startsWith('gt.') ? v > w(f.slice(3)) : f.startsWith('in.') ? list(f).includes(v) : false;
            });
            let out = [], sent = q.postData() ? JSON.parse(q.postData()) : null;
            if (m === 'GET') out = [...rows.values()].filter(fits).sort((a, b) => micro(a.updated_at) - micro(b.updated_at));
            if (m === 'PATCH') for (const row of [...rows.values()].filter(fits)) { const next = { ...row, ...sent, updated_at: now() }; rows.set(row.k, next); out.push(next); me.tell(next); }
            if (m === 'POST') for (const x of sent) { if (rows.has(x.k) && /ignore-dup/.test(q.headers().prefer)) continue; const next = { ...x, updated_at: now() }; rows.set(x.k, next); out.push(next); me.tell(next); }
            const from = +u.searchParams.get('offset') || 0;
            out = out.slice(from, from + Math.min(1000, +u.searchParams.get('limit') || 1000));
            const cols = (u.searchParams.get('select') || 'k').split(','), body = JSON.stringify(out.map(r => Object.fromEntries(cols.map(c => [c, r[c]]))));
            log.push({ m, bytes: body.length, sent: q.postData()?.length || 0, rows: out.length, values: cols.includes('v') ? out.length : 0 });
            await route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body });
        }
    };
    me.device = async (browser, { data = {}, paired = true, options = {}, engine = process.env.SYNC_ENGINE } = {}) => {
        const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 744 }, ...options });
        await context.route('**/*', async route => {
            const u = new URL(route.request().url());
            if (u.origin === HOST) return me.answer(route);
            if (u.pathname === '/sdk.js') return route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: SDK });
            if (u.protocol === 'file:') return route.continue();
            if (u.origin !== 'http://app.test') return route.abort();
            const name = decodeURIComponent(u.pathname.slice(1));
            if (name === 'blank.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Blank</title><p>Blank page</p>' });
            if (name === 'bare.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Bare</title><script src="sync-config.js"></script><script src="sync-engine.js"></script><input id="field">' });
            if (name === 'sync-config.js') return route.fulfill({ contentType: 'text/javascript', body: `window.TRACKERS_SYNC_CONFIG={supabaseUrl:'${HOST}',supabaseAnonKey:'made-up',sdkUrl:'http://app.test/sdk.js',debounceMs:60}` });
            const file = name === 'sync-engine.js' && engine ? path.resolve(engine) : path.join(root, name);
            if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
            return route.fulfill({ contentType: { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/json' }[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
        });
        const page = await context.newPage(); pages.add(page);
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto('http://app.test/blank.html');
        await page.evaluate(([d, code]) => { for (const k in d) localStorage[k] = typeof d[k] === 'string' ? d[k] : JSON.stringify(d[k]); if (code) localStorage.__sync_cred_v1 = code; }, [data, paired ? CODE : '']);
        const self = {
            page, context, errors,
            open: async (name = 'bare.html') => { await page.goto('http://app.test/' + name); if (paired) await self.online(); },
            leave: () => page.goto('http://app.test/blank.html'),
            online: () => page.waitForFunction(() => window.__TRACKERS_SYNC__?.status().status === 'online', null, { timeout: 15000 }),
            get: k => page.evaluate(k => JSON.parse(localStorage[k] ?? 'null'), k),
            // A change by the person, so a key press comes first.
            edit: async (k, fn, arg) => { await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))); return page.evaluate(([k, f, arg]) => { const v = JSON.parse(localStorage[k] ?? 'null'); const out = (0, eval)('(' + f + ')')(v, arg); localStorage.setItem(k, JSON.stringify(out === undefined ? v : out)); }, [k, fn.toString(), arg]); },
            sync: () => page.evaluate(() => window.__TRACKERS_SYNC__.forceSync()),
            calm: async () => { for (let i = 0, quiet = 0; i < 60 && quiet < 3; i++) { await page.waitForTimeout(60); quiet = await page.evaluate(() => window.__TRACKERS_SYNC__.status().pending) ? 0 : quiet + 1; } }
        };
        return self;
    };
    return me;
}
module.exports = { cloud, CODE, HOST };
