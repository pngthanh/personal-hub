# PThanh Hub v7

Ứng dụng web và Windows giúp sinh viên theo dõi điểm học tập, chi tiêu, tiền trọ, lịch bảo trì xe và bảo hành thiết bị.

**JavaScript · React · Vite · Electron · Supabase**

**[Xem dữ liệu mẫu (không cần đăng nhập)](https://pngthanh.github.io/personal-hub/?demo)** · [Mở bản web](https://pngthanh.github.io/personal-hub/)

> **In English** — PThanh Hub is a personal management app for university students, available as a web app (PWA) and a Windows desktop app (Electron). It calculates GPA following the university's official grading rules and forecasts the scores needed to reach a graduation target, schedules loan instalments, subscriptions and rent, tracks vehicle maintenance and device warranties. Data is stored locally first (browser storage or a JSON file with daily backups) and can optionally sync between devices through Supabase with row-level security. Try it with sample data: <https://pngthanh.github.io/personal-hub/?demo>

## Dùng thử

Mở đường dẫn **Xem dữ liệu mẫu** ở trên, hoặc bấm **Xem dữ liệu mẫu** ở màn hình đăng nhập.

- Dữ liệu mẫu hoàn toàn giả lập, đủ cả 5 phần: điểm và GPA, chi tiêu, nhà trọ, bảo trì xe, thiết bị.
- Gợi ý: vào **Học tập → Dự đoán & mục tiêu**, đổi điểm dự kiến của một học phần để xem GPA tốt nghiệp thay đổi.
- Thay đổi chỉ lưu tạm trong tab đang mở. **Đặt lại** để quay về dữ liệu ban đầu, **Thoát** để rời chế độ mẫu.
- Chế độ mẫu không đọc hoặc ghi dữ liệu thật, không đồng bộ lên Supabase, không đồng bộ cổng sinh viên.

## Lưu trữ và đồng bộ

- **Web** lưu dữ liệu trong `localStorage` của trình duyệt. Trên iPhone, mở bằng Safari → Chia sẻ → *Thêm vào MH chính*.
- **Windows** lưu tại `%APPDATA%\PThanh Hub\data.json`, giữ tối đa 30 bản sao lưu hằng ngày trong thư mục `backups`.
- **Đồng bộ tùy chọn** qua Supabase khi đăng nhập cùng tài khoản. Mỗi phần (Học tập, Chi tiêu, Nhà trọ, Xe, Thiết bị) được gộp riêng: phần nào sửa sau thì giữ phần đó. Cài đặt giao diện và thông báo lưu riêng trên từng thiết bị.

## Tính năng chính

- **Học tập** tính điểm theo quy chế của trường, đã đối chiếu với cổng sinh viên:
  - Điểm học phần = tổng thành phần × trọng số riêng của từng môn, làm tròn 1 chữ số.
  - GPA học kỳ tính cả môn F. GPA tích lũy chỉ tính môn đạt và lấy lần cao nhất. Không tính GDTC, GDQP-AN, Sinh hoạt lớp.
  - Tab **GPA chính thức**: bảng điểm theo học kỳ, biểu đồ, phân bố điểm chữ.
  - Tab **Dự đoán & mục tiêu**:
    - danh sách môn còn lại: đang học, phải học lại, chưa học, tự chọn, học kỳ 9;
    - chọn điểm dự kiến từng môn, GPA tốt nghiệp tính lại ngay;
    - máy tính "cuối kỳ cần bao nhiêu";
    - gợi ý học cải thiện, cảnh báo mốc học lại 5%.
  - Tab **Chương trình khung**: trạng thái từng môn.
  - **Đồng bộ cổng sinh viên** (bản Windows): bạn tự đăng nhập trong cửa sổ của app, app đọc trang Kết quả học tập và Chương trình khung. App không lưu mật khẩu, phiên đăng nhập bị xoá sau khi đọc xong.
  - **Nhập điểm tay**: môn đã có điểm tổng kết tự rời khỏi danh sách dự đoán.
- **Chi tiêu**:
  - khoản trả góp (mỗi khoản có ngày trả riêng, mỗi kỳ có thể khác số tiền), gói thuê bao gia hạn, khoản cố định, khoản phát sinh;
  - tab Hàng tháng gom mọi khoản phải chi theo ngày, kèm lịch tháng.
- **Nhà trọ**: số điện, nước cũ tự lấy từ số mới của tháng trước. Tiền trọ tự hiện ở Chi tiêu vào ngày đóng.
- **Bảo trì xe**: tab Thay nhớt (gợi ý khoảng km nên thay lần tới) và tab Bảo trì & sửa chữa.
- **Thiết bị & bảo hành**: serial, hạn bảo hành, thông tin pin.
- **Bản Windows**: thông báo trước và đúng ngày phải đóng tiền, chạy nền ở khay hệ thống, tuỳ chọn khởi động cùng Windows.

## Cài đặt đồng bộ (làm 1 lần)

1. Supabase → SQL Editor, chạy 2 file:
   - `supabase/pthanh_hub_v7.sql`: bảng, hàm gộp và RLS của PThanh Hub;
   - `supabase/pthanh_learn.sql`: tiến độ các app học.
2. GitHub → Settings → Secrets and variables → Actions → *Variables*: thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY`. Khi build Pages, app xuất thêm `config.json` để bản Windows tự lấy cấu hình.
3. Đăng nhập trong app. Web hiện màn hình đăng nhập; bản Windows vào **Cài đặt → Đồng bộ laptop ↔ điện thoại**.

## App học

Ba app học nằm cùng trang GitHub Pages, dùng chung project Supabase và chung tài khoản với PThanh Hub:

| App | Địa chỉ | Thư mục |
|---|---|---|
| Pre TOEIC – Học dễ, nhớ lâu | https://pngthanh.github.io/personal-hub/toeic/ | `public/toeic` |
| Anh văn căn bản 2 | https://pngthanh.github.io/personal-hub/av2/ | `public/av2` |
| Bơi Không Phao (học lập trình) | https://pngthanh.github.io/personal-hub/code/ | `public/code` (nội dung gốc ở `learn-src/code`) |

- Tiến độ học lưu vào bảng `pthanh_learn_docs`, qua lớp tương thích `public/learn/learn-sync.js`.
- Nút ☁ trong app dùng để đăng nhập và đăng xuất. Màu xanh: đã đồng bộ, cam: đang lưu hoặc chờ mạng, xám: chưa đăng nhập.
- Mất mạng vẫn học được (mỗi app có service worker riêng), có mạng lại tự gửi lên.
- **Bản Windows**: mỗi app có bộ cài riêng. Bài học được đóng gói sẵn trong app (Electron, giao thức `pthub://<app>/`).

`.github/workflows/keep-alive.yml` gọi hàm `pthanh_keepalive` 3 ngày một lần, để project Supabase miễn phí không bị tạm dừng vì ít hoạt động.

## Chạy và đóng gói

```bash
npm install
npm test                 # kiểm thử lõi tính điểm, lịch chi tiêu, chuyển dữ liệu, đồng bộ, dữ liệu mẫu
npm run dev              # chạy giao diện trên trình duyệt
npm start                # chạy app Electron
npm run dist:win         # bộ cài PThanh Hub: release/PThanh-Hub-Setup-<version>.exe
npm run dist:learn       # bộ cài 3 app học: release-learn/*-Setup-<version>.exe
```

Bản Windows được build bằng `electron-builder --win dir`, gắn icon bằng `resedit` (không cần Wine), rồi đóng bộ cài bằng NSIS (`build/installer.nsi`, `build/installer-learn.nsi`). Cùng một lệnh chạy được trên Windows và Linux.

- **Cần cài:** Node.js ≥ 22.12 (kèm npm) và Git. Không cần cài thêm gì khác: lần đóng gói đầu tiên, electron-builder tự tải NSIS 3.0.4.1 (có kiểm checksum) vào thư mục cache của nó, rồi `scripts/build-tools.mjs` chọn đúng `makensis` theo hệ điều hành (`Bin\makensis.exe` trên Windows, `linux/makensis` trên Linux).
- **Máy không có mạng hoặc muốn dùng NSIS đã cài sẵn:** đặt `ELECTRON_BUILDER_NSIS_DIR` là thư mục NSIS (vd `C:\Program Files (x86)\NSIS`), hoặc `MAKENSIS` là đường dẫn tới `makensis.exe`.
- Đường dẫn dự án có khoảng trắng hoặc tiếng Việt vẫn đóng gói bình thường.

## Cấu trúc

```
electron/       main.cjs (cửa sổ, khay, thông báo, IPC) · store.cjs (file JSON + sao lưu) · portal.cjs (đồng bộ cổng SV) · preload.cjs
learn-desktop/  app Windows cho 3 app học
src/lib/        grading.js (tính điểm, dự đoán) · money.js (lịch chi tiêu) · data.js (cấu trúc dữ liệu, chuyển dữ liệu cũ)
                portal.js (gộp dữ liệu cổng) · cloud.js + sync.jsx (đồng bộ Supabase) · demo.js (chế độ dữ liệu mẫu)
src/pages/      Overview · Study · Spending · Rent · Vehicle · Devices · Settings
public/         PWA (manifest, service worker) + 3 app học
supabase/       SQL: bảng, hàm, RLS
tests/          node --test
```

Repo không chứa dữ liệu cá nhân. Các file kiểm thử dùng dữ liệu riêng được liệt kê trong `.gitignore` và chỉ để trên máy.
