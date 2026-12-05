# Khá Là Niche

Trò chơi chạy tĩnh trên [GitHub Pages](https://phamtanvn.github.io/kha-la-niche/). Puffer Party 1v1 ghép người chơi qua máy chủ WebSocket trên Render tại `wss://kln-puffer-match.onrender.com`.

## Hạ tầng đang chạy

- GitHub Actions tự triển khai trang sau mỗi lần cập nhật nhánh `main`.
- Render Free có thể tạm ngừng dịch vụ khi vắng hoạt động; lần kết nối đầu sau đó có thể mất khoảng 50 giây.

## Triển khai lại

1. Tạo một repository GitHub và đẩy mã lên nhánh `main`.
2. Trong **Settings → Pages**, chọn nguồn **GitHub Actions**.
3. Tạo Blueprint trên Render từ repository; cấu hình trong `render.yaml` sẽ tạo máy chủ `kln-puffer-match`.
4. Nếu Render cấp tên miền khác, cập nhật URL WebSocket trong `match-config.js`.

## Puffer 1v1

Hai người được ghép nhanh, nhận cùng bộ câu hỏi và chơi đồng thời. Máy chủ so sánh điểm khi cả hai hoàn tất. Kết quả hiện được gửi từ trình duyệt, phù hợp chơi vui nhưng không dùng cho bảng xếp hạng có thưởng hoặc cần chống gian lận.
