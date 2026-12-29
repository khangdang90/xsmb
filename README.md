# Xổ số miền Bắc

App xem kết quả và thống kê: https://khangdang90.github.io/xsmb/

## Sửa online

1. Mở file trên GitHub, bấm hình cây bút, sửa rồi bấm **Commit changes**.
2. Chờ 1–2 phút, đóng hẳn app trên điện thoại rồi mở lại (cần có mạng).

| File | Dùng để làm gì |
|---|---|
| `index.html` | Giao diện, đăng nhập, lấy dữ liệu |
| `thongke.js` | Các phép tính: thống kê, xác suất kỳ sau, soi cầu |
| `sw.js` | Lưu app để xem khi mất mạng. Sửa app xong thì tăng số ở `VERSION`, và sửa dòng `v1.20` ở cuối `index.html` cho khớp (`xsmb-v21` thì ghi `v1.21`) |
| `ket_qua.csv` | Kết quả từ 28/12/2025, GitHub tự thêm mỗi tối. Đừng tải bản cũ đè lên |
| `lich_su.txt` | Kết quả 18/08/2007–27/12/2025. Sửa file này thì đổi tên kho `xsdl-1` trong `index.html` |
| `du_phong.js`, `.github/workflows/du-phong.yml` | Máy chủ dự phòng, chạy mỗi tối trên GitHub |
| `apps-script.gs` | Bản chép của máy chủ Google, đã che mã bảng tính (`SHEET_ID`). Sửa ở đây **không** đổi máy chủ thật: phải dán vào Apps Script, điền lại mã rồi triển khai phiên bản mới |
| `thu_app.js` | Bài kiểm tra: `node thu_app.js`; chạy thử trên máy: `node thu_app.js serve` |
