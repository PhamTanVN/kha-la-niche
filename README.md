# Khá Là Niche

Trò chơi chạy tĩnh trên GitHub Pages. Chế độ Puffer 1v1 dùng thêm máy chủ WebSocket riêng; GitHub Pages không chạy được máy chủ ghép trận.

## Triển khai

1. Tạo một repository GitHub, đẩy các tệp dự án lên nhánh `main`.
2. Trong **Settings → Pages**, đặt nguồn triển khai là **GitHub Actions**. Workflow `.github/workflows/pages.yml` sẽ đăng trang sau mỗi lần cập nhật nhánh `main`.
3. Trên Render, tạo một Blueprint từ repository này. Render sẽ dùng `render.yaml` để triển khai máy chủ WebSocket `kln-puffer-match`.
4. Nếu Render cấp tên miền khác, cập nhật URL `wss://...` trong `match-config.js`, rồi đẩy thay đổi lên GitHub.

Render Free có thể tạm ngừng dịch vụ khi không có hoạt động; trận đầu sau thời gian nghỉ có thể cần chờ máy chủ khởi động.

## Puffer 1v1

Hai người được ghép nhanh, nhận cùng bộ câu hỏi và chơi đồng thời. Máy chủ so sánh điểm khi cả hai hoàn tất. Kết quả hiện được gửi từ trình duyệt, phù hợp chơi vui nhưng không dùng cho bảng xếp hạng có thưởng hoặc cần chống gian lận.
