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
function lichSu(loto) { // 5 lô có xác suất cao nhất và 5 lô khan ở mọi kỳ từ kỳ 101, chỉ dùng dữ liệu trước đó; cộng dồn để chạy nhanh với hàng nghìn kỳ
  const dem = Array(100).fill(0), dem30 = Array(100).fill(0), cuoi = Array(100).fill(-1), ra = []; // dem, dem30: số kỳ có về từ đầu và trong 30 kỳ cuối; cuoi: kỳ về gần nhất
  const top5 = hon => { // hon(x, y): lô x đứng trước lô y; bằng nhau thì số nhỏ đứng trước
    const bo = [];
    for (let c = 0; c < 100; c++) {
      let j = bo.length;
      while (j && hon(c, bo[j - 1])) j--;
      if (j < 5) { bo.splice(j, 0, c); bo.length = Math.min(bo.length, 5); }
    }
    return bo.map(c => CAP[c]);
  };
  loto.forEach((ky, i) => {
    if (i >= 100) {
      const p = dem.map((d, c) => tinhP(d, i, dem30[c], i - 1 - cuoi[c]));
      ra.push({ i, xs: top5((x, y) => p[x] > p[y]), gan: top5((x, y) => cuoi[x] < cuoi[y]) });
    }
    new Set(ky).forEach(c => { dem[+c]++; dem30[+c]++; cuoi[+c] = i; });
    if (i >= 30) new Set(loto[i - 30]).forEach(c => dem30[+c]--);
  });
  return ra;
}
const P1 = 1 - 0.99 ** 27; // xác suất một lô bất kỳ có về trong 1 kỳ, khoảng 23,8%
// Xác suất từng lô về ở kỳ sau, cao trước. Hồi quy logistic, hệ số học từ 4.745 kỳ (03/2008–05/2021).
// Chấm trên 2.034 kỳ sau đó: 5 lô xếp đầu về 23,8%, bằng chọn bừa. Cả 3 hệ số đều không khác 0 có ý nghĩa thống kê.
function tinhP(dai, n, gan, khan) { // số kỳ có về trong n kỳ, trong 30 kỳ cuối, số kỳ chưa về
  const z = (k, m) => (k / m - P1) * Math.sqrt(m / P1 / (1 - P1));
  return 1 / (1 + Math.exp(1.1613 - 0.0027 * z(dai, n) - 0.0054 * z(gan, 30) + 0.0012 * (Math.min(khan, 40) / 4.2 - 0.75)));
}
function xacSuat(loto) {
  const dai = demKy(loto), gan = demKy(loto.slice(-30));
  return CAP.map(c => ({ c, p: tinhP(dai[c], loto.length, gan[c], soKyChuaVe(loto, c)) })).sort((a, b) => b.p - a.p || a.c - b.c);
}
function xacSuatBo(k) { // k lô khác nhau: có ít nhất một lô về, và cả k lô cùng về trong 1 kỳ
  let ca = 0, toHop = 1;
  for (let j = 0; j <= k; j++) { ca += (j % 2 ? -1 : 1) * toHop * (1 - j / 100) ** 27; toHop = toHop * (k - j) / (j + 1); }
  return { itNhat: 1 - (1 - k / 100) ** 27, ca };
}
if (typeof module !== 'undefined') module.exports = { demCap, soKyChuaVe, chonNong, chonGan, demKy, chonTyLe, thuLai, lichSu, xacSuat, xacSuatBo };
