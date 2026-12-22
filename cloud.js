// Optional Google sign-in and grade syncing for Gradefolio (Supabase).
// The publishable key is meant to be public; database rules let each person reach only their own row.
(() => {
const URL_ = 'https://uzmjytwztwmtgjevycsx.supabase.co', PUB = 'sb_publishable_Lpp-aqr4Hx764dBU6QIVbA_76HglUKx';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js', SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
const G = window.GF, $ = i => document.getElementById(i), S = v => String(v ?? '').slice(0, 60), arr = v => Array.isArray(v) ? v : [];
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch {} };
let sb = null, user = null, acct = read('gradefolio-acct'), busy = false, again = false, timer = 0, pending = null, note = '';

const norm = d => ({ total: S(d?.total ?? '144'), sems: arr(d?.sems).slice(0, 14).map(s => ({ q: +s.q ? 1 : 0, g: S(s.g), h: S(s.h),
  s: arr(s.s).slice(0, 60).map(r => ({ n: S(r.n), m: S(r.m), c: [1, 2, 3, 4, 5, 6].includes(+r.c) ? String(+r.c) : '3' })) })) });
const pay = () => JSON.stringify(norm(G.st()));
const filled = d => d.sems.some(s => s.g.trim() || s.h.trim() || s.s.some(r => r.m.trim() || r.n.trim()));
const mineFilled = () => !G.st().ex && filled(norm(G.st()));
let last = pay();
const setAcct = a => { acct = a; write('gradefolio-acct', a); };

// ---- interface
document.head.insertAdjacentHTML('beforeend', `<style>
#acctb{width:46px;height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);display:grid;place-items:center;flex:none;font-weight:700}
#acctb.on{background:var(--tint);color:var(--deep);border-color:transparent}
#acct-p{position:absolute;right:16px;top:74px;z-index:9;width:min(340px,calc(100% - 32px));max-height:calc(100vh - 90px);overflow-y:auto;animation:rise .2s}
#acct-p p{margin:6px 0 14px;font-size:15px}#acct-p .btn{width:100%;margin-top:8px}#acct-p .small{font-size:14px;color:var(--soft);margin:12px 0 0}#acct-p a,#privacy a{color:inherit}
#pick{border:0;border-radius:22px;background:var(--card);color:var(--ink);padding:22px;width:min(400px,calc(100% - 32px))}#pick::backdrop{background:rgb(30 25 45/.45)}#pick .btn{width:100%;margin-top:10px;flex-direction:column;gap:0;padding:10px}#pick small{font-weight:500}
@media(max-width:659px){#acct-p{top:66px}header .in{gap:9px}header .in>#acctb{margin-left:auto}#lookb{margin-left:0!important}header .sub{font-size:13px;white-space:nowrap}}@media(max-width:355px){header .sub{display:none}}#sample .ghost{background:var(--card)}#sample .btn{flex:1 1 130px}</style>`);
$('lookb').insertAdjacentHTML('beforebegin', '<button id="acctb" data-c="1" aria-label="Account" aria-expanded="false" aria-controls="acct-p"></button>');
$('look-p').insertAdjacentHTML('afterend', '<div id="acct-p" class="card" hidden><h2 id="a-h"></h2><p id="a-t"></p><p id="a-s" role="status" class="small" style="margin:0 0 6px"></p><div id="a-b"></div></div>');
document.body.insertAdjacentHTML('beforeend', '<dialog id="pick" aria-labelledby="pk-h"><h2 id="pk-h">Which grades do you want to keep?</h2><p class="sub" style="margin-top:8px">This device and your account have different grades. The ones you don’t choose will be replaced.</p><button class="btn" data-c="1" id="pk-a"></button><button class="btn" data-c="3" id="pk-d"></button></dialog>');
$('mine').insertAdjacentHTML('afterend', '<button class="btn ghost" id="s-in">Sign in</button>');
document.querySelector('#v-rules .grid').insertAdjacentHTML('beforeend', `<div class="card wide" id="privacy"><h2>About and privacy</h2><ul class="rules">
<li>Gradefolio is made by a student. It isn’t an official NUML website.</li>
<li><b>Without signing in,</b> your grades stay only in this browser.</li>
<li><b>If you sign in with Google,</b> your name, email address, profile picture link and grades are stored in Gradefolio’s online database (Supabase), so they can appear on your other devices.</li>
<li>Other users can’t see your grades. The person who runs Gradefolio can technically access the database, but it’s used only to run the site. Nothing is sold or used for ads.</li>
<li>You can delete your account and its online grades at any time from the account button at the top.</li></ul></div>`);
const person = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.500 20c.8-3.800 3.700-6 7.500-6s6.700 2.200 7.500 6"/></svg>';
const show = o => { $('acct-p').hidden = !o; $('acctb').setAttribute('aria-expanded', o); if (o) { $('look-p').hidden = true; $('lookb').setAttribute('aria-expanded', false); } };
const status = t => { note = t; $('a-s').textContent = t; };
function render() {
  const name = user?.user_metadata?.full_name || user?.email || '';
  $('acctb').className = user ? 'on' : ''; user ? $('acctb').textContent = (name[0] || '?').toUpperCase() : $('acctb').innerHTML = person;
  $('s-in').hidden = !!user; $('a-h').textContent = user ? name : 'Your grades on every device';
  $('a-t').textContent = user ? user.email : 'Sign in to see the same grades on your phone and laptop. It’s optional: the calculator works without an account.';
  $('a-b').innerHTML = user ? '<button class="btn ghost" id="a-out">Sign out</button><button class="btn ghost" id="a-del">Delete my account</button>'
    : '<button class="btn" data-c="1" id="a-in">Continue with Google</button><p class="small">Signing in stores your grades online. <a href="#" id="a-priv">Read about privacy</a></p>';
  $('a-s').textContent = note;
}
$('acctb').onclick = () => show($('acct-p').hidden);
addEventListener('click', e => { if (!e.target.closest('#acct-p,#acctb,#s-in,#pick') && document.contains(e.target)) show(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
$('s-in').onclick = () => { show(true); $('a-in')?.focus(); };
$('a-b').onclick = async e => { const id = e.target.id, b = e.target;
  if (id === 'a-priv') { e.preventDefault(); show(false); G.go('rules'); $('privacy').scrollIntoView(); }
  if (id === 'a-in') signIn(b);
  if (id === 'a-out') signOut(b);
  if (id === 'a-del') { if (b.dataset.sure) return remove(b); b.dataset.sure = 1; b.textContent = 'Tap again to delete it for good'; b.style.color = 'var(--bad)'; } };

// ---- account
let loading;
const lib = () => loading ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { loading = null; s.remove(); no(Error('offline')); }; document.head.append(s); }).then(() => {
  sb = window.supabase.createClient(URL_, PUB, { auth: { flowType: 'pkce', storageKey: 'gradefolio-auth' } });
  sb.auth.onAuthStateChange((_, s) => { const u = s?.user || null, changed = u?.id !== user?.id; user = u; render(); if (changed && u) setTimeout(sync, 0); });
});
async function signIn(b) { b.disabled = true; status('Opening Google…');
  try { await lib(); const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/', queryParams: { prompt: 'select_account' } } }); if (error) throw error; }
  catch { b.disabled = false; status('Couldn’t reach the sign-in service. Check your internet and try again.'); } }
const forget = () => { setAcct(null); G.reset(null); last = pay(); };
async function signOut(b) { b.disabled = true; clearTimeout(timer); if (acct?.dirty || busy) { status('Saving first…'); again = false; while (busy) await new Promise(r => setTimeout(r, 100)); await sync(); }
  if (pending) return;
  if (acct?.dirty) { b.disabled = false; return status('Your latest changes aren’t saved online yet. Connect to the internet, then sign out.'); }
  await sb.auth.signOut({ scope: 'local' }); user = null; forget(); note = 'Signed out. Your grades are safe in your account.'; render(); }
async function remove(b) { b.disabled = true; clearTimeout(timer); status('Deleting…'); const { error } = await sb.rpc('delete_my_account');
  if (error) { b.disabled = false; return status('Couldn’t delete it. Check your internet and try again.'); }
  setAcct(null); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); user = null; note = 'Account deleted. Your grades are now only on this device.'; render(); }

// ---- syncing
const SAVED = 'Grades saved to your account.';
function adopt(row) { const d = norm(row.data); setAcct({ id: user.id, at: row.updated_at, dirty: false }); const same = JSON.stringify(d) === pay() && !G.st().ex; last = JSON.stringify(d); if (!same) G.reset(d); last = pay(); setAcct({ ...acct, dirty: false }); status(SAVED); }
async function put(at) { const snap = pay(), data = JSON.parse(snap), t = sb.from('gradebooks');
  const { data: r, error } = at ? await t.update({ data }).eq('user_id', user.id).eq('updated_at', at).select('updated_at').maybeSingle() : await t.insert({ data }).select('updated_at').single();
  if (error?.code === '23505' || (!error && !r)) { again = true; return; }
  if (error) throw error;
  setAcct({ id: user.id, at: r.updated_at, dirty: pay() !== snap }); if (acct.dirty) again = true; status(SAVED); }
async function sync() {
  if (!user || pending) return; if (busy) { again = true; return; }
  busy = true; again = false; clearTimeout(timer); status('Saving…'); const id = user.id;
  try { const { data: row, error } = await sb.from('gradebooks').select('data,updated_at').maybeSingle(); if (error) throw error;
    if (user?.id === id) { const mine = acct?.id === id, local = mineFilled();
      if (!row) { if (local) await put(null); else { setAcct({ id, at: null, dirty: false }); status('Signed in. Grades you enter will be saved to your account.'); } }
      else if (mine && acct.at === row.updated_at) { if (acct.dirty) await put(row.updated_at); else status(SAVED); }
      else if ((mine && !acct.dirty) || !local || JSON.stringify(norm(row.data)) === pay()) adopt(row);
      else ask(row); } }
  catch { status('Saved on this device. It will sync when you’re back online.'); }
  busy = false; if (again && !pending) timer = setTimeout(sync, 300);
}
const sum = d => { const n = d.sems.filter(s => G.calc(s).h).length; let q = 0, h = 0; d.sems.forEach(s => { const r = G.calc(s); q += r.q; h += r.h; }); return `${n} semester${n === 1 ? '' : 's'}, CGPA ${(h ? q / h : 0).toFixed(2)}`; };
function ask(row) { pending = row; status('Choose which grades to keep.'); show(false);
  $('pk-a').innerHTML = `Use my account’s grades<small>${sum(norm(row.data))}</small>`; $('pk-d').innerHTML = `Use this device’s grades<small>${sum(norm(G.st()))}</small>`; $('pick').showModal(); }
$('pick').addEventListener('cancel', e => e.preventDefault());
$('pk-a').onclick = () => { const r = pending; pending = null; $('pick').close(); adopt(r); };
$('pk-d').onclick = async () => { const r = pending; pending = null; $('pick').close(); setAcct({ id: user.id, at: r.updated_at, dirty: true }); sync(); };
G.onsave = () => { const p = pay(); if (p === last) return; last = p; if (!acct || G.st().ex) return; setAcct({ ...acct, dirty: true }); if (user) { status('Saving…'); clearTimeout(timer); timer = setTimeout(sync, 1200); } };
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; acct = read('gradefolio-acct') || acct; const l = read('gradia-1');
  if (l && !l.ex && JSON.stringify(norm(l)) !== pay()) { last = JSON.stringify(norm(l)); G.reset(norm(l)); } sync(); });

const q = new URLSearchParams(location.search);
if (q.get('error')) { note = 'Sign-in was cancelled or didn’t work. Please try again.'; history.replaceState(null, '', location.pathname); show(true); }
render();
if (q.get('code') || read('gradefolio-auth')) lib().catch(() => status('Saved on this device. It will sync when you’re back online.'));
})();
