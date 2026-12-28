# Sổ Phường Ngày (Đợt 3 tháng 10 ngày / 100 ngày)

Ứng dụng web & PWA hỗ trợ thu phường ngày (cắt lãi đầu kỳ, trả đều hằng ngày), thiết kế chữ to rõ, thao tác 1 chạm cho người lớn tuổi, lưu offline trên điện thoại và đồng bộ nhiều máy qua Node.js + SQLite.

## Tính năng chính
- **Thu hôm nay (1 chạm)**: Bấm 1 nút `Thu ...` để ghi thu 1 ngày; tự động cộng tổng thực thu trong ngày; có nút **Hoàn tác** ngay nếu bấm nhầm.
- **Đóng bù / Đóng gộp / Đóng thiếu / Khất nợ**: Hỗ trợ thu nhiều ngày một lúc, thu bù phần thiếu cũ, nhập số tiền đóng một phần, hoặc đánh dấu **Khất hôm nay** kèm ghi chú.
- **Sổ khách & Bảng 100 ngày**: Tạo dây mới (nhập Mệnh giá + Cắt lãi đầu kỳ hoặc Thực giao, tự tính tiền/ngày); xem bảng 100 ô ngày trực quan (đã đóng, thiếu/khất, trễ, chưa tới) và lịch sử thu tiền.
- **Offline-first + Đồng bộ nhiều máy (SQLite)**: Tự động lưu ngay vào máy (`localStorage`) khi mất mạng; tự đồng bộ với máy chủ Node/SQLite (`/api/sync`) khi có mạng.
- **Sao lưu & Khôi phục qua Zalo**: Xuất/nhập file `.json` để gửi vào Zalo "Cloud của tôi" dự phòng.

## Cách chạy (Dev & Production)
```bash
# 1. Cài đặt thư viện
pnpm install

# 2. Chạy chế độ phát triển (Frontend Vite + Backend SQLite)
pnpm run dev

# 3. Build & chạy bản chính thức (1 cổng duy nhất, mặc định :3000)
pnpm run build
pnpm start
```

- Dữ liệu SQLite được lưu tại `data/phuong.db`. Có thể đổi cổng bằng biến môi trường `PORT=8080 pnpm start` hoặc đường dẫn DB bằng `DB_PATH=...`.
- Để kiểm tra code:
  ```bash
  pnpm run typecheck
  pnpm test
  ```
