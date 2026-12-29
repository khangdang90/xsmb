// Chạy thử trên máy, không đụng tới Google thật.
//   node thu_app.js        → kiểm tra Apps Script (Sheet giả, trang xổ số thật) và phép thống kê
//   node thu_app.js serve  → mở app ở http://localhost:8123, /api chạy đúng code trong apps-script.gs
const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const doc = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const CID = /CLIENT_ID = '([^']+)'/.exec(doc('apps-script.gs'))[1];

function mayChu(csv) {
  const sheets = {}, lich = [];
  const sheet = () => {
    const v = [];
    return { v, appendRow: r => v.push(r), getLastRow: () => v.length, getDataRange: () => ({ getValues: () => v.map(r => [...r]) }),
      getRange: (r, c, n, m) => {
        const o = { setNumberFormat: () => o, getValues: () => v.slice(r - 1, r - 1 + n).map(x => x.slice(c - 1, c - 1 + m)),
          setValues: a => { a.forEach((x, i) => { v[r - 1 + i] = v[r - 1 + i] || []; x.forEach((y, j) => { v[r - 1 + i][c - 1 + j] = y; }); }); return o; },
          sort: () => { const p = v.splice(r - 1, n).sort((a, b) => a[0] < b[0] ? -1 : 1); v.push(...p); } };
        return o;
      } };
  };
  const ss = { getSheetByName: t => sheets[t] || null, insertSheet: t => (sheets[t] = sheet()), getOwner: () => ({ getEmail: () => 'Chu@example.com' }) };
  const tra = (code, s) => ({ getResponseCode: () => code, getContentText: () => s });
  const trig = { timeBased: () => trig, everyDays: () => trig, atHour: h => (lich.push(h), trig), nearMinute: () => trig, inTimezone: () => trig, create: () => {} };
  const ctx = vm.createContext({ console: { log: () => {} }, SpreadsheetApp: { openById: () => ss }, LockService: { getScriptLock: () => ({ tryLock: () => true }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => trig },
    ContentService: { MimeType: {}, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), parseCsv: s => s.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(l => l.split(',')),
      formatDate: (d, tz) => d.toLocaleDateString('sv-SE', { timeZone: tz }) },
    UrlFetchApp: { fetch: u => {
      if (u.includes('ket_qua.csv')) return tra(200, csv);
      if (u.includes('tokeninfo')) { // token giả "email|tên"; "sai" = token không hợp lệ
        const [email, name] = decodeURIComponent(u.split('id_token=')[1]).split('|');
        return email === 'sai' ? tra(400, '') : tra(200, JSON.stringify({ aud: CID, email, name, email_verified: 'true' }));
      }
      return tra(200, execFileSync('curl', ['-sL', '-m', '20', '-A', 'Mozilla/5.0', u], { encoding: 'utf8', maxBuffer: 1e8 }));
    } } });
  vm.runInContext(doc('apps-script.gs'), ctx);
  return { sheets, lich, ctx, post: d => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(d) } }).s) };
}

const csv = doc('ket_qua.csv');
if (process.argv[2] === 'serve') {
  const m = mayChu(csv); m.ctx.caiDat();
  const kieu = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', txt: 'text/plain', webmanifest: 'application/manifest+json' };
  require('http').createServer((q, s) => {
    if (q.url === '/api') { let b = ''; q.on('data', x => b += x).on('end', () => s.end(JSON.stringify(m.post(JSON.parse(b))))); return; }
    const f = q.url === '/' ? 'index.html' : q.url.slice(1).split('?')[0];
    if (!['index.html', 'thongke.js', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'lich_su.txt'].includes(f)) { s.statusCode = 404; return s.end(); }
    s.setHeader('Content-Type', kieu[f.split('.').pop()] + '; charset=utf-8'); s.end(fs.readFileSync(__dirname + '/' + f));
  }).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
} else {
  // Bỏ 2 kỳ cuối khỏi dữ liệu ban đầu → caiDat phải tự tải bù từ trang thật và ra đúng như cũ
  const dong = csv.trim().split(/\r?\n/), m = mayChu(dong.slice(0, -2).join('\n'));
  // caiDat chỉ tải bù 15 ngày → coi như đang ở tối ngày cuối của ket_qua.csv, để file cũ vẫn kiểm tra được
  m.ctx.gio = Date.parse(dong[dong.length - 1].slice(0, 10) + 'T14:00:00Z');
  vm.runInContext('const gioThat = Date.now; Date.now = () => gio; caiDat(); Date.now = gioThat;', m.ctx);
  const goc = dong.slice(1).map(l => { const [n, ...s] = l.split(','); return n + '|' + s.join(' '); });
  const co = m.sheets.KetQua.v.slice(1).map(r => r.join('|'));
  assert.deepStrictEqual(co.slice(0, goc.length), goc); assert.deepStrictEqual(m.lich, [19, 21]);
  assert.throws(() => m.ctx.docTrang('<title>1/1/2020</title>', '2026-12-27'));
  // Hai trang nguồn phải ra cùng một kết quả, cùng thứ tự; du_phong.js đọc giống apps-script.gs
  const lay = u => execFileSync('curl', ['-sL', '-m', '20', '-A', 'Mozilla/5.0', u], { encoding: 'utf8', maxBuffer: 1e8 }), P = require('./du_phong.js');
  const h1 = lay('https://xosodaiphat.com/xsmb-27-12-2026.html'), h2 = lay('https://www.kqxs.vn/mien-bac?date=27-12-2026'), dung = goc.find(g => g.startsWith('2026-12-27')).split('|')[1];
  for (const f of [m.ctx, P]) { assert.equal(f.docTrang(h1, '2026-12-27').join(' '), dung); assert.equal(f.docTrang2(h2, '2026-12-27').join(' '), dung); }
  assert.throws(() => P.docTrang2(h2, '2026-12-26'));
  assert.equal(m.post({ credential: 'sai' }).error, 'login');
  assert.equal(m.post({ key: 'bịa' }).error, 'login'); assert.equal(m.post({}).error, 'login');
  const a = m.post({ credential: 'Thu@example.com|=HYPERLINK("x")', ua: 'x' }), nd = m.sheets.NguoiDung.v;
  assert.equal(a.rows.length, co.length); assert.equal(nd[1][1], 'thu@example.com'); assert.equal(nd[1][2][0], "'");
  assert.ok(m.post({ key: a.key }).rows); assert.equal(nd[1][5], 2);
  const p = m.post({ key: a.key, ping: 1 }); // ping: không đếm lần mở, không gửi kết quả, người thường không thấy danh sách
  assert.equal(nd[1][5], 2); assert.deepStrictEqual(Object.keys(p), ['key']); assert.ok(!a.users);
  const chu = m.post({ credential: 'chu@example.com|Chủ' }), u = chu.users.find(x => x.email === 'thu@example.com');
  assert.equal(chu.ten, 'Chủ'); assert.equal(m.post({ key: chu.key }).ten, 'Chủ');
  assert.equal(chu.users.length, 2); assert.equal(u.lan, 2); assert.ok(u.giay < 60 && !u.chan);
  assert.ok(!JSON.stringify(chu.users).includes(a.key)); assert.ok(m.post({ key: chu.key, ping: 1 }).users);
  nd[1][7] = 'x'; // chủ app gõ x vào cột Chặn
  assert.equal(m.post({ key: a.key }).error, 'denied'); assert.equal(m.post({ credential: 'thu@example.com|T' }).error, 'denied');
  const T = require('./thongke.js'), loto = goc.filter(g => g < '2026-12-28').map(g => g.split('|')[1].split(' ').map(s => s.slice(-2)));
  assert.deepStrictEqual(T.chonNong(loto), ['04', '97', '08', '19', '32']); assert.deepStrictEqual(T.chonGan(loto), ['12', '30', '28', '72', '89']);
  assert.equal(T.thuLai(loto, T.chonNong), 324 / 1305); assert.equal(T.thuLai(loto, T.chonGan), 311 / 1305); // số từ thong_ke.py
  for (const x of T.lichSu(loto)) { const truoc = loto.slice(0, x.i); assert.deepStrictEqual([x.xs, x.gan], [T.xacSuat(truoc).slice(0, 5).map(y => y.c), T.chonGan(truoc)]); } // cách cộng dồn phải ra như cách tính thẳng
  // Gan cực đại và số cầu cho 29/12/2026, đã đối chiếu với rongbachkim.net
  const du = [...doc('lich_su.txt').trim().split(/\r?\n/).map(l => l.slice(11).split(' ')), ...goc.filter(g => g < '2026-12-28').map(g => g.split('|')[1].split(' ')),
    '37376 68568 88941 47275 28198 81119 14899 55095 68832 52311 4400 6193 9922 2941 3924 6094 4563 6102 0099 0703 740 665 953 79 70 78 96'.split(' ')];
  const gm = T.ganMax(du.map(k => k.map(s => s.slice(-2)))), sc = T.soCau(du);
  assert.deepStrictEqual([gm['12'], gm['30'], gm['28']], [25, 29, 30]);
  assert.deepStrictEqual([sc['07'], sc['70'], sc['14'], sc['04'], sc['99'], sc['12'], sc['00']], [4, 4, 3, 2, 2, 1, 0]);
  assert.equal(Object.keys(sc).filter(c => c[0] <= c[1]).reduce((t, c) => t + sc[c], 0), 82);
  assert.equal(nd[1][5], 2); // các lần ping và bị chặn ở trên không được cộng số lần mở
  for (const f of [...doc('sw.js').matchAll(/'\.\/([^']+)'/g)]) assert.ok(fs.existsSync(__dirname + '/' + f[1]), f[1]); // thiếu một file thì app không lưu được để xem khi mất mạng
  assert.equal(/>v1\.(\d+)</.exec(doc('index.html'))[1], /xsmb-v(\d+)/.exec(doc('sw.js'))[1]); // số bản ở cuối app phải khớp sw.js
  console.log('TẤT CẢ ĐẠT');
}
