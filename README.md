# PThanh Hub v7

App quản lý cá nhân: học tập, chi tiêu, nhà trọ, bảo trì xe, thiết bị & bảo hành.

- **Laptop (Windows):** app `.exe` (Electron). Dữ liệu lưu trong 1 file JSON trên máy (`%APPDATA%\PThanh Hub\data.json`), tự sao lưu mỗi ngày vào thư mục `backups` (giữ 30 bản).
- **Điện thoại (iPhone):** bản web tại https://pngthanh.github.io/personal-hub/ — mở bằng Safari → Chia sẻ → *Thêm vào MH chính* để dùng như app.
- **Đồng bộ:** đăng nhập cùng 1 tài khoản Supabase trên cả hai máy. Mỗi phần (Học tập, Chi tiêu, Nhà trọ, Xe, Thiết bị) được gộp riêng: phần nào sửa sau thì giữ phần đó. Mất mạng vẫn dùng được, có mạng lại tự đồng bộ. Cài đặt (giao diện, thông báo) giữ riêng từng máy.

## Tính năng chính

- **Học tập** tính điểm đúng theo quy chế CTUET, đã đối chiếu với cổng sinh viên:
  - điểm học phần = tổng thành phần × trọng số (mỗi môn có trọng số riêng), làm tròn 1 chữ số;
  - GPA học kỳ tính cả môn F; GPA tích lũy chỉ tính môn đạt, lấy lần cao nhất; không tính GDTC, GDQP-AN, Sinh hoạt lớp.
  - Tab **GPA chính thức**: bảng điểm theo học kỳ, biểu đồ, phân bố điểm chữ.
  - Tab **Dự đoán & mục tiêu**: danh sách môn còn lại (đang học, phải học lại, chưa học, tự chọn, học kỳ 9), chọn điểm dự kiến, GPA tốt nghiệp tính lại ngay, máy tính "cuối kỳ cần bao nhiêu", gợi ý học cải thiện, cảnh báo mốc học lại 5%.
  - Tab **Chương trình khung**: trạng thái từng môn.
  - **Đồng bộ cổng SV**: mở cửa sổ đăng nhập `sinhvien.ctuet.edu.vn`, bạn tự đăng nhập, app đọc trang Kết quả học tập và Chương trình khung. App không lưu mật khẩu; phiên đăng nhập bị xóa sau khi đọc.
  - **Nhập điểm tay**: môn có điểm tổng kết tự rời danh sách dự đoán.
- **Chi tiêu**: khoản vay trả góp (mỗi khoản có ngày trả riêng), gói gia hạn (eSIM, iCloud+…), khoản cố định, khoản phát sinh. Tab Hàng tháng gom mọi khoản phải chi theo ngày, kèm lịch tháng.
- **Nhà trọ**: số điện/nước cũ tự lấy từ số mới tháng trước; tiền trọ tự hiện ở Chi tiêu vào ngày đóng.
- **Bảo trì xe**: tab Thay nhớt (khoảng km nên thay lần tới) và tab Bảo trì & sửa chữa.
- **Thiết bị & bảo hành**: serial, hạn bảo hành, thông tin pin.
- Thông báo Windows trước và đúng ngày phải đóng tiền; chạy nền ở khay hệ thống; tùy chọn khởi động cùng Windows.

## Cài đặt đồng bộ (làm 1 lần)

1. Supabase → SQL Editor → chạy file `supabase/pthanh_hub_v7.sql` (tạo bảng `pthanh_hub_v7`, không đụng bảng cũ `personal_hub_state`) và `supabase/pthanh_learn.sql` (tiến độ các app học).
2. GitHub → Settings → Secrets and variables → Actions → *Variables*: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (đã có từ app cũ). Khi build Pages, app xuất thêm `config.json` để bản `.exe` tự lấy cấu hình.
3. Đăng nhập trong app: điện thoại hiện màn hình đăng nhập; laptop vào **Cài đặt → Đồng bộ laptop ↔ điện thoại**.

## App học (đồng bộ chung tài khoản)

Ba app học nằm cùng trang GitHub Pages, dùng chung project Supabase và **chung tài khoản** với PThanh Hub (đăng nhập ở một app là các app khác cũng đăng nhập theo):

| App | Địa chỉ | Thư mục |
|---|---|---|
| Pre TOEIC – Học dễ, nhớ lâu | https://pngthanh.github.io/personal-hub/toeic/ | `public/toeic` |
| Anh văn căn bản 2 | https://pngthanh.github.io/personal-hub/av2/ | `public/av2` |
| Bơi Không Phao (học code) | https://pngthanh.github.io/personal-hub/code/ | `public/code` (nội dung gốc ở `learn-src/code`) |

- Các app này ban đầu viết cho Claude (lưu tiến độ bằng `window.claude.use('db')`). File `public/learn/claude-shim.js` tạo một `window.claude` thay thế, lưu vào bảng `pthanh_learn_docs` trên Supabase, nên app chạy được mà không cần tài khoản Claude.
- Nút ☁ ở góc màn hình: đăng nhập, đăng xuất, nhập tiến độ từ file. Xanh = đã đồng bộ, cam = đang lưu/chờ mạng, xám = chưa đăng nhập.
- Mất mạng vẫn học được (service worker riêng mỗi app); có mạng lại tự gửi lên. Mở lại app thì lấy tiến độ mới từ máy khác.
- Giọng đọc dùng giọng có sẵn của máy. Bản này không có huấn luyện viên AI (chỉ có ở bản trên Claude).
- Cài như app trên iPhone: Safari → Chia sẻ → *Thêm vào MH chính*.
- **Bản Windows:** mỗi app có bộ cài riêng (`PreTOEIC-Setup`, `AnhVanCanBan2-Setup`, `BoiKhongPhao-Setup`). Bài học đóng gói sẵn trong app (học được khi mất mạng), tiến độ đồng bộ với bản web qua cùng tài khoản. Code ở `learn-desktop/` (Electron, giao thức `pthub://<app>/`), đóng gói bằng `npm run dist:learn` (hoặc `node scripts/build-learn.mjs toeic`), bộ cài ra `release-learn/`.
- Pre TOEIC có giao diện riêng cho màn hình rộng (từ 1100px): thanh bên, trang chủ dạng thẻ lớn, biểu đồ 7 ngày, hai khoá học xếp cạnh nhau.

SQL: chạy thêm `supabase/pthanh_learn.sql` (bảng + RLS + hàm `pthanh_keepalive`).
`.github/workflows/keep-alive.yml` gọi `pthanh_keepalive` 3 ngày một lần để project Supabase miễn phí không bị tạm dừng vì ít hoạt động.

## Chạy và đóng gói

```bash
npm install
npm test                 # kiểm thử lõi tính điểm, lịch chi tiêu, chuyển dữ liệu app cũ
npm run dev              # chạy giao diện trên trình duyệt (dữ liệu lưu localStorage)
npm start                # chạy app Electron
npm run dist:win         # đóng gói Windows: release/win-unpacked + release/PThanh-Hub-Setup-<version>.exe
```

Bản build Windows dùng `electron-builder --win dir`, sau đó gắn icon bằng `resedit` (không cần Wine) và đóng bộ cài bằng NSIS (`build/installer.nsi`, chạy bằng `makensis`).

## Cấu trúc

```
electron/      main.cjs (cửa sổ, khay, thông báo, IPC) · store.cjs (file JSON + sao lưu) · portal.cjs (đồng bộ cổng SV) · preload.cjs
src/lib/       grading.js (tính điểm, dự đoán) · portal.js (gộp dữ liệu cổng) · money.js (lịch chi tiêu) · data.js (cấu trúc dữ liệu, chuyển từ app cũ)
              cloud.js (gộp dữ liệu theo từng phần) · sync.jsx (đăng nhập, đồng bộ Supabase, realtime)
public/        manifest + service worker cho iPhone (PWA)
supabase/      pthanh_hub_v7.sql (bảng + hàm gộp + RLS)
src/pages/     Overview · Study · Spending · Rent · Vehicle · Devices · Settings
tests/         node --test
```

> `tests/fixtures/portal-raw.mjs`, `tests/portal-real.test.mjs` và `scripts/make-seed.mjs` dùng bảng điểm thật nên nằm trong `.gitignore`. Đừng đưa các file này lên repo công khai.
