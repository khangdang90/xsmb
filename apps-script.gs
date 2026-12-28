// Apps Script ghi vào Google Sheet "Xổ số miền Bắc". Chạy trên máy chủ Google nên không cần bật máy tính.
// Cài lần đầu: dán file này vào Apps Script, chạy hàm caiDat một lần, rồi Deploy dạng Web app.
// Trang tính KetQua: ngày + 27 số. Trang tính NguoiDung: ai đã đăng nhập; gõ x vào cột "Chặn" để không cho người đó vào nữa.
const CLIENT_ID = '496068483901-6vqjrtcr1usct0q08d4fh3fkqdhsgqut.apps.googleusercontent.com';
const CSV_URL = 'https://khangdang90.github.io/xsmb/ket_qua.csv'; // dữ liệu ban đầu
const SHEET_ID = 'DIEN_MA_BANG_TINH'; // bảng tính "Xổ số miền Bắc"
const GIO_VN = 'Asia/Ho_Chi_Minh';
// Số lượng giải, số chữ số: ĐB, G1 ... G7
const GIAI = [[1, 5], [1, 5], [2, 5], [6, 5], [4, 4], [6, 4], [3, 3], [4, 2]];

function caiDat() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  if (!ss.getSheetByName('NguoiDung')) {
    ss.insertSheet('NguoiDung').appendRow(['Đăng nhập lúc', 'Email', 'Tên', 'Thiết bị', 'Mã phiên', 'Số lần mở', 'Mở gần nhất', 'Chặn']);
  }
  if (!ss.getSheetByName('KetQua')) {
    const csv = Utilities.parseCsv(UrlFetchApp.fetch(CSV_URL).getContentText('UTF-8')).slice(1);
    const sh = ss.insertSheet('KetQua');
    sh.appendRow(['Ngày', 'ĐB G1 G2×2 G3×6 G4×4 G5×6 G6×3 G7×4']);
    sh.getRange(2, 1, csv.length, 2).setNumberFormat('@').setValues(csv.map(r => [r[0], r.slice(1).join(' ')]));
  }
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  // Kết quả có sau 18:30; lần 21 giờ để bù nếu lần 19 giờ bị lỗi mạng
  [19, 21].forEach(h => ScriptApp.newTrigger('capNhat').timeBased().everyDays(1).atHour(h).nearMinute(15).inTimezone(GIO_VN).create());
  capNhat();
}

// Tìm các ngày còn thiếu trong 15 ngày gần nhất rồi tải bù
function capNhat() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // đang có lần khác chạy → tránh ghi trùng ngày
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName('KetQua');
  const coRoi = new Set(docKetQua().map(r => r[0]));
  for (let i = 14; i >= 0; i--) {
    const ngay = Utilities.formatDate(new Date(Date.now() - i * 864e5), GIO_VN, 'yyyy-MM-dd');
    if (coRoi.has(ngay)) continue;
    try {
      const so = taiNgay(ngay);
      sh.getRange(sh.getLastRow() + 1, 1, 1, 2).setNumberFormat('@').setValues([[ngay, so.join(' ')]]);
    } catch (e) { console.log(ngay + ': ' + e.message); } // chưa quay, nghỉ Tết hoặc lỗi mạng → lần sau thử lại
  }
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).sort(1);
}

// Thử xosodaiphat.com trước, hỏng thì sang kqxs.vn
function taiNgay(ngay) {
  const [y, m, d] = ngay.split('-');
  let loi;
  for (const [url, docSo] of [[`https://xosodaiphat.com/xsmb-${+d}-${+m}-${y}.html`, docTrang], [`https://www.kqxs.vn/mien-bac?date=${d}-${m}-${y}`, docTrang2]]) {
    try {
      const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
      return docSo(r.getContentText('UTF-8'), ngay);
    } catch (e) { loi = e; }
  }
  throw loi;
}

// Trả về 27 số dạng chữ (giữ số 0 ở đầu); trang sai ngày hoặc thiếu giải thì báo lỗi
function docTrang(html, ngay) {
  const [y, m, d] = ngay.split('-');
  const tieuDe = (/<title>([\s\S]*?)<\/title>/.exec(html) || ['', ''])[1];
  if (!tieuDe.includes(`${+d}/${+m}/${y}`) && !tieuDe.includes(`${d}/${m}/${y}`)) throw new Error('trang không đúng ngày');
  let bang = html.slice(html.indexOf('<td>G.ĐB'));
  const so = [];
  GIAI.forEach(([n, dai], i) => {
    const dong = new RegExp(`^<td>G\\.${i || 'ĐB'}([\\s\\S]*?)(?:<tr>|</table>)`).exec(bang);
    const ds = dong ? [...dong[1].matchAll(/>\s*(\d+)\s*<\/span>/g)].map(x => x[1]) : [];
    if (ds.length !== n || ds.some(x => x.length !== dai)) throw new Error('chưa đủ giải');
    so.push(...ds);
    bang = bang.slice(dong[0].length);
  });
  return so;
}

// Trang dự phòng kqxs.vn: mỗi số có data-value và data-prize từ 1 (ĐB) đến 8 (G7)
function docTrang2(html, ngay) {
  const [y, m, d] = ngay.split('-');
  if (!((/<title>([^<]*)/.exec(html) || ['', ''])[1]).includes(`${d}/${m}/${y}`)) throw new Error('trang không đúng ngày');
  const ds = [...html.matchAll(/data-value="(\d+)"[^>]*data-prize="(\d)"/g)];
  const mau = GIAI.flatMap(([n, dai], i) => Array(n).fill([dai, String(i + 1)]));
  if (ds.length !== 27 || ds.some((x, i) => x[1].length !== mau[i][0] || x[2] !== mau[i][1])) throw new Error('chưa đủ giải');
  return ds.map(x => x[1]);
}

function docKetQua() {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName('KetQua');
  return sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
}

// App gửi credential (vừa đăng nhập Google) hoặc key (đã đăng nhập từ trước) → trả kết quả, hoặc "denied"
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName('NguoiDung');
    const ds = sh.getDataRange().getValues().slice(1);
    const biChan = email => ds.some(r => r[1] === email && String(r[7]).trim());
    let key = d.key, email, ten;
    if (d.credential) {
      // Google kiểm tra chữ ký token → không giả email được
      const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(d.credential), { muteHttpExceptions: true });
      const t = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : {};
      if (t.aud !== CLIENT_ID || !t.email || String(t.email_verified) !== 'true') return traLoi({ error: 'login' });
      email = t.email.toLowerCase(); ten = t.name;
      if (biChan(email)) return traLoi({ error: 'denied' });
      key = Utilities.getUuid();
      sh.appendRow([new Date(), email, safe(t.name), safe(d.ua), key, 1, new Date(), '']);
    } else {
      const i = ds.findIndex(r => key && r[4] === key);
      if (i < 0) return traLoi({ error: 'login' });
      email = ds[i][1]; ten = ds[i][2];
      if (biChan(email)) return traLoi({ error: 'denied' });
      // ping: app đang mở tự báo, không tính là một lần mở
      if (d.ping) sh.getRange(i + 2, 7, 1, 1).setValues([[new Date()]]);
      else sh.getRange(i + 2, 6, 1, 2).setValues([[Number(ds[i][5]) + 1, new Date()]]);
    }
    return traLoi({ key, ten: d.ping ? undefined : ten, rows: d.ping ? undefined : docKetQua(), users: email === emailChu() ? dsNguoiDung() : undefined });
  } catch (err) {
    return traLoi({ error: 'server' });
  }
}

// Chủ bảng tính là chủ app, chỉ người này được xem danh sách người dùng
function emailChu() { return SpreadsheetApp.openById(SHEET_ID).getOwner().getEmail().toLowerCase(); }

// Gộp các lần đăng nhập theo email. Không gửi mã phiên ra ngoài
function dsNguoiDung() {
  const m = {};
  SpreadsheetApp.openById(SHEET_ID).getSheetByName('NguoiDung').getDataRange().getValues().slice(1).forEach(r => {
    const u = m[r[1]] = m[r[1]] || { email: r[1], dangNhap: 0, lan: 0, giay: Infinity, chan: false };
    u.ten = r[2]; u.dangNhap++; u.lan += Number(r[5]); u.chan = u.chan || !!String(r[7]).trim();
    u.giay = Math.min(u.giay, Math.round((Date.now() - (new Date(r[6]).getTime() || 0)) / 1000));
  });
  return Object.values(m);
}

// Chữ bắt đầu bằng = + - @ bị Sheets hiểu là công thức → thêm ' để thành chữ thường
function safe(v) { const s = String(v || '').slice(0, 200); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }
function traLoi(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
