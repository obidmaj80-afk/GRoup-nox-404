const express = require('express'), session = require('cookie-session'), multer = require('multer');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const E = process.env;
for (const k of ['CLIENT_ID','CLIENT_SECRET','BOT_TOKEN','GUILD_ID','OWNER_ID','BASE_URL','SESSION_SECRET'])
  if (!E[k]) throw new Error('Missing ' + k + ' in .env');

const DATA = E.DATA_DIR || path.join(__dirname, 'data');
const UP = path.join(DATA, 'files'), DB = path.join(DATA, 'tools.json');
fs.mkdirSync(UP, { recursive: true });
if (!fs.existsSync(DB)) fs.writeFileSync(DB, '[]');
const load = () => JSON.parse(fs.readFileSync(DB));
const save = t => fs.writeFileSync(DB, JSON.stringify(t, null, 2));
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(session({ name: 'nox', secret: E.SESSION_SECRET, maxAge: 7 * 864e5, httpOnly: true,
  sameSite: 'lax', secure: E.BASE_URL.startsWith('https') }));

// فحص العضوية عن طريق البوت (يتخزن 15 ثانية بس)
const cache = new Map();
async function isMember(id) {
  const c = cache.get(id);
  if (c && Date.now() - c.at < 15000) return c.ok;
  const r = await fetch(`https://discord.com/api/v10/guilds/${E.GUILD_ID}/members/${id}`,
    { headers: { Authorization: 'Bot ' + E.BOT_TOKEN } });
  if (!r.ok && r.status !== 404) throw new Error('Discord API ' + r.status);
  const ok = r.ok && (!E.ROLE_ID || (await r.json()).roles.includes(E.ROLE_ID));
  cache.set(id, { ok, at: Date.now() });
  return ok;
}
async function member(req, res, next) {
  const u = req.session.user;
  if (u && await isMember(u.id)) return next();
  req.session = null;
  res.redirect(u ? '/?kicked=1' : '/');
}
const owner = (req, res, next) => req.session.user.id === E.OWNER_ID ? next() : res.sendStatus(403);

const page = body => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>GRoup #nox 404</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;900&family=Russo+One&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css"></head><body>${body}</body></html>`;

app.get('/', (req, res) => {
  if (req.session.user) return res.redirect('/tools');
  res.send(page(`<main class="gate"><img class="logo" src="/logo.jpg" alt="GRoup #nox 404">
<p>${req.query.kicked ? 'ما تقدر تدخل، لازم تكون داخل السيرفر.' : 'الدخول لأعضاء السيرفر بس'}</p>
<a class="btn" href="/login">وثّق نفسك بديسكورد</a>
${E.INVITE ? `<a href="${esc(E.INVITE)}">ادخل السيرفر</a>` : ''}
<div class="owner"><img src="/law.jpg" alt=""><div><strong>LAW</strong><small>صاحب الموقع</small></div></div></main>`));
});

const redirect_uri = E.BASE_URL + '/callback';
app.get('/login', (req, res) => {
  req.session.state = crypto.randomBytes(16).toString('hex');
  res.redirect('https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: E.CLIENT_ID, redirect_uri, response_type: 'code', scope: 'identify', state: req.session.state }));
});
app.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  if (!code || !req.session.state || state !== req.session.state) return res.redirect('/');
  const t = await (await fetch('https://discord.com/api/v10/oauth2/token', { method: 'POST',
    body: new URLSearchParams({ client_id: E.CLIENT_ID, client_secret: E.CLIENT_SECRET,
      grant_type: 'authorization_code', code, redirect_uri }) })).json();
  const u = await (await fetch('https://discord.com/api/v10/users/@me',
    { headers: { Authorization: 'Bearer ' + t.access_token } })).json();
  if (!u.id || !await isMember(u.id)) { req.session = null; return res.redirect('/?kicked=1'); }
  req.session = { user: { id: u.id, name: u.global_name || u.username } };
  res.redirect('/tools');
});

app.get('/tools', member, (req, res) => {
  const u = req.session.user, admin = u.id === E.OWNER_ID;
  const cards = load().map(t => `<article><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>
<a class="btn" href="/go/${t.id}">${t.file ? 'تحميل' : 'فتح'}</a>
${admin ? `<form method="post" action="/delete/${t.id}" onsubmit="return this.b.dataset.ok||!(this.b.dataset.ok=1,this.b.textContent='اضغط مرة ثانية للتأكيد')"><button name="b" class="del">حذف</button></form>` : ''}</article>`).join('')
    || '<p>ما فيه أدوات للحين.</p>';
  const form = admin ? `<form class="add" method="post" action="/add" enctype="multipart/form-data"><h2>إضافة أداة</h2>
<input name="name" placeholder="اسم الأداة" required><input name="desc" placeholder="الوصف">
<input name="url" type="url" placeholder="رابط (أو ارفع ملف تحت)"><input name="file" type="file">
<button class="btn">أضف الأداة</button></form>` : '';
  res.send(page(`<header><div class="owner"><img src="/law.jpg" alt="LAW"><div><strong>LAW</strong><small>صاحب الموقع</small></div></div>
<a href="/logout">خروج (${esc(u.name)})</a></header>
<main><h1 dir="ltr"><b>GRoup</b><span>#nox</span><em>404</em></h1><section class="grid">${cards}</section>${form}</main>
<script>setInterval(()=>fetch('/ping',{redirect:'manual'}).then(r=>{if(r.type==='opaqueredirect')location='/?kicked=1'}),20000)</script>`));
});
app.get('/ping', member, (req, res) => res.sendStatus(204));

const upload = multer({ dest: UP, limits: { fileSize: 50 * 1024 * 1024 } });
app.post('/add', member, owner, upload.single('file'), (req, res) => {
  const { name, desc = '', url = '' } = req.body, f = req.file;
  if (!name || (!f && !/^https?:\/\//i.test(url))) {
    if (f) fs.unlinkSync(f.path);
    return res.status(400).send(page('<main><p>حط اسم الأداة ومعه رابط أو ملف.</p><a href="/tools">رجوع</a></main>'));
  }
  const t = load();
  t.push({ id: crypto.randomUUID(), name, desc, url, file: f && f.filename,
    orig: f && Buffer.from(f.originalname, 'latin1').toString('utf8') });
  save(t);
  res.redirect('/tools');
});
app.post('/delete/:id', member, owner, (req, res) => {
  const t = load(), x = t.find(i => i.id === req.params.id);
  if (x && x.file) fs.rmSync(path.join(UP, x.file), { force: true });
  save(t.filter(i => i !== x));
  res.redirect('/tools');
});
app.get('/go/:id', member, (req, res) => {
  const x = load().find(i => i.id === req.params.id);
  if (!x) return res.sendStatus(404);
  if (x.file) res.download(path.join(UP, x.file), x.orig);
  else res.redirect(x.url);
});
app.get('/logout', (req, res) => { req.session = null; res.redirect('/'); });
app.listen(E.PORT || 3000, () => console.log('شغال على ' + E.BASE_URL));
