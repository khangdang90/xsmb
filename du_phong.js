// Máy chủ dự phòng: GitHub Actions chạy file này mỗi tối, thêm các ngày còn thiếu trong 15 ngày gần nhất vào ket_qua.csv.
// Không liên quan tới Google, nên máy chủ Google sập thì app vẫn có kết quả mới. Hai hàm đọc trang giống apps-script.gs.
const fs = require('fs');
const GIAI = [[1, 5], [1, 5], [2, 5], [6, 5], [4, 4], [6, 4], [3, 3], [4, 2]];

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

async function taiNgay(ngay) {
  const [y, m, d] = ngay.split('-');
  let loi;
  for (const [url, docSo] of [[`https://xosodaiphat.com/xsmb-${+d}-${+m}-${y}.html`, docTrang], [`https://www.kqxs.vn/mien-bac?date=${d}-${m}-${y}`, docTrang2]]) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const so = docSo(await r.text(), ngay);
      console.log(ngay, 'từ', new URL(url).hostname);
      return so;
    } catch (e) { loi = e; console.log(ngay, new URL(url).hostname, e.message); }
  }
  throw loi;
}

async function chay() {
  const [dau, ...dong] = fs.readFileSync('ket_qua.csv', 'utf8').trim().split(/\r?\n/);
  const co = new Set(dong.map(l => l.slice(0, 10)));
  for (let i = 14; i >= 0; i--) {
    const ngay = new Date(Date.now() - i * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
    if (co.has(ngay)) continue;
    try { dong.push([ngay, ...await taiNgay(ngay)].join(',')); } catch (e) {} // chưa quay hoặc nghỉ Tết → lần sau thử lại
  }
  fs.writeFileSync('ket_qua.csv', [dau, ...dong.sort()].join('\r\n') + '\r\n');
}
if (require.main === module) chay();
module.exports = { docTrang, docTrang2 };
