# PThanh Personal Hub

Bản viết lại độc lập bằng React/Vite để chạy miễn phí trên GitHub Pages. Project không dùng PHP/MySQL và không chứa dữ liệu cá nhân.

## Chức năng
- Dashboard tổng quan.
- GPA: học kỳ, môn học, giữa kỳ 40%, cuối kỳ 60%, tự tính tổng kết, hệ 4, điểm chữ, GPA học kỳ/tích lũy.
- Môn thường: **GK 40% + CK 60%**. Đồ án: **chỉ nhập điểm GK và dùng làm điểm tổng kết**.
- Môn chưa có điểm tổng kết không tham gia GPA. Môn **F vẫn tính GPA học kỳ nhưng không được cộng vào GPA tích lũy và tín chỉ tích lũy**, đúng theo bảng điểm trường đã đối chiếu.
- GPA hiển thị 2 chữ số thập phân với làm tròn half-up để các mốc như `2.775 → 2.78` và `3.525 → 3.53` khớp cách trường hiển thị.
- Dự đoán GPA.
- Điện/nước/tiền trọ.
- Khoản phải trả và trạng thái đã trả.
- Nhật ký bảo trì xe.
- Hồ sơ pin.
- Xuất/nhập backup JSON.
- Responsive mobile + desktop.

## Chạy thử trên máy (không bắt buộc)
```bash
npm install
npm run dev
```

## Đưa lên GitHub Pages
1. Tạo repository mới trên GitHub, ví dụ `personal-hub`.
2. Upload **các file bên trong thư mục này** lên repository (không upload `pthanh-private-import.json`).
3. Vào **Settings → Pages**.
4. Ở **Build and deployment / Source**, chọn **GitHub Actions**.
5. Workflow trong `.github/workflows/deploy.yml` sẽ tự build và deploy.
6. Sau khi workflow hoàn tất, GitHub Pages cung cấp link dạng `https://TEN-GITHUB.github.io/personal-hub/`.
7. Mở link đó trên điện thoại → Cài đặt → Nhập backup → chọn file `pthanh-private-import.json`.

## Dữ liệu
Dữ liệu lưu bằng `localStorage` của trình duyệt. Vì vậy source GitHub không chứa bảng điểm, hóa đơn hay dữ liệu cá nhân. Khi đổi trình duyệt/điện thoại, dùng **Cài đặt → Xuất backup**, rồi nhập file đó ở thiết bị mới.

> GitHub Pages là hosting tĩnh miễn phí, nên không có PHP/MySQL. Nếu sau này cần đồng bộ tự động giữa nhiều thiết bị, có thể bổ sung một backend miễn phí như Supabase/Firebase mà không cần đổi giao diện/logic GPA.


## v5
- Bỏ module Pin, làm mới giao diện sáng/tối, sửa sidebar desktop và thêm reset riêng dữ liệu Khoản phải trả.
