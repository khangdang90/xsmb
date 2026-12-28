// Phép thống kê, giống thong_ke.py. loto: mảng các kỳ (cũ → mới), mỗi kỳ là 27 chuỗi 2 số cuối.
const CAP = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));

function demCap(loto) { // số lần về của từng cặp
  const d = Object.fromEntries(CAP.map(c => [c, 0]));
  for (const ky of loto) for (const x of ky) d[x]++;
  return d;
}
function soKyChuaVe(loto, c) {
  for (let i = loto.length - 1; i >= 0; i--) if (loto[i].includes(c)) return loto.length - 1 - i;
  return loto.length;
}
function chonNong(loto) { // về nhiều nhất trong 30 kỳ cuối
  const d = demCap(loto.slice(-30));
  return [...CAP].sort((a, b) => d[b] - d[a] || a - b).slice(0, 5);
}
function chonGan(loto) { // lâu chưa về nhất
  const g = Object.fromEntries(CAP.map(c => [c, soKyChuaVe(loto, c)]));
  return [...CAP].sort((a, b) => g[b] - g[a] || a - b).slice(0, 5);
}
const demKy = loto => demCap(loto.map(ky => [...new Set(ky)])); // số kỳ có về; về 2 lần trong một kỳ vẫn tính 1
function chonTyLe(loto) { // nhiều kỳ có về nhất, tính trên mọi kỳ
  const s = demKy(loto);
  return [...CAP].sort((a, b) => s[b] - s[a] || a - b).slice(0, 5);
}
function thuLai(loto, cach) { // tỷ lệ về nếu chọn theo cách này ở mọi kỳ từ kỳ 101, chỉ dùng dữ liệu trước đó
  let trung = 0;
  for (let i = 100; i < loto.length; i++) for (const c of cach(loto.slice(0, i))) if (loto[i].includes(c)) trung++;
  return trung / ((loto.length - 100) * 5);
}
function lichSu(loto) { // bộ số ở mọi kỳ từ kỳ 101, chỉ dùng dữ liệu trước đó
  return loto.slice(100).map((_, k) => { const truoc = loto.slice(0, 100 + k); return { i: 100 + k, nong: chonNong(truoc), gan: chonGan(truoc) }; });
}
if (typeof module !== 'undefined') module.exports = { demCap, soKyChuaVe, chonNong, chonGan, demKy, chonTyLe, thuLai, lichSu };
