# Gửi email và nhắc nhở tự động

## Hệ thống làm được gì

| Việc | Ở đâu |
|---|---|
| Gửi nhắc nhở thủ công cho nhiều sinh viên của nhiều hoạt động (thông báo trong hệ thống và/hoặc email) | Cán bộ → **Gửi nhắc nhở** (hoặc nút "Gửi nhắc nhở" trong chi tiết hoạt động) |
| Tự nhắc sinh viên đã đăng ký trước giờ hoạt động diễn ra (nội dung tự chọn) | Cán bộ → Hoạt động → Thêm/Sửa → mục "Tự động nhắc sinh viên đã đăng ký" |
| Tự nhắc hằng ngày sinh viên thiếu tiêu chí / có nguy cơ không đạt (mỗi người 7 ngày mới nhắc lại) | Cán bộ → Cần chú ý → ô "Tự động nhắc hằng ngày" |

Biến tự điền trong nội dung: `{ten}` `{hoatdong}` `{thoigian}` `{diadiem}`.

## 1. Cấu hình gửi email (chọn một cách)

### Cách A: Gmail SMTP (tài khoản Gmail của bạn)
1. Bật **Xác minh 2 bước** cho tài khoản Gmail (myaccount.google.com → Bảo mật).
2. Tạo **Mật khẩu ứng dụng**: myaccount.google.com/apppasswords → đặt tên bất kỳ → copy chuỗi 16 ký tự.
3. Đặt biến môi trường: `SMTP_USER` = địa chỉ Gmail, `SMTP_PASS` = mật khẩu ứng dụng vừa tạo (không phải mật khẩu Gmail).

Lưu ý: **Render gói miễn phí chặn cổng SMTP**, nên cách này chạy được ở máy local hoặc khi Render nâng gói trả phí. Gmail giới hạn khoảng 500 thư/ngày.

### Cách B: Brevo qua HTTPS (chạy được trên Render miễn phí, 300 thư/ngày)
1. Tạo tài khoản tại brevo.com → Senders → thêm và **xác minh** địa chỉ Gmail của bạn làm người gửi.
2. SMTP & API → API Keys → tạo khóa.
3. Đặt biến môi trường: `BREVO_API_KEY` = khóa vừa tạo, `MAIL_FROM` = địa chỉ Gmail đã xác minh.

Thư gửi qua Brevo có thể vào hộp thư rác nhiều hơn so với gửi trực tiếp từ Gmail.

Ở đâu đặt biến: Render → service → **Environment** (rồi deploy lại); chạy local thì ghi vào `backend/.env`.
Kiểm tra: vào trang **Gửi nhắc nhở**, dòng dưới ô "Gửi email" ghi đã cấu hình hay chưa.
`MAIL_DRY_RUN=true` để thử mà không gửi thật.

### Cách C: Google Apps Script (gửi bằng chính tài khoản Google/mail sinh viên TDTU)

Dùng khi trường không cho "mật khẩu ứng dụng" và không cho mở script công khai (không có lựa chọn "Anyone"). Backend xếp thư vào hàng đợi, script của bạn **tự gọi ra** backend mỗi phút để lấy thư và gửi bằng tài khoản của bạn. Thư đến chậm tối đa khoảng 1 phút. Chạy được trên Render miễn phí.

1. Đăng nhập tài khoản Google muốn dùng để gửi, vào `script.google.com`, mở (hoặc tạo) một dự án.
2. Xóa mã cũ, dán đoạn sau. Đổi `SECRET` thành một chuỗi bí mật dài do bạn tự đặt (ghi nhớ để dùng ở bước 4):

   ```js
   const API = 'https://student-activity-api-w982.onrender.com/api';
   const SECRET = 'doi-thanh-chuoi-bi-mat-cua-ban';

   function sendQueued() {
     const headers = { 'x-mail-secret': SECRET };
     const res = UrlFetchApp.fetch(API + '/mail/outbox', { headers: headers, muteHttpExceptions: true });
     if (res.getResponseCode() !== 200) return;
     const items = JSON.parse(res.getContentText());
     if (!items.length) return;
     const results = items.map(function (m) {
       try {
         MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.body, htmlBody: m.html, name: 'Khoa CNTT - TDTU' });
         return { id: m.id, ok: true };
       } catch (e) {
         return { id: m.id, ok: false, error: String(e) };
       }
     });
     UrlFetchApp.fetch(API + '/mail/outbox/ack', {
       method: 'post', contentType: 'application/json', headers: headers,
       payload: JSON.stringify({ results: results }), muteHttpExceptions: true,
     });
   }
   ```
3. Lưu. Chọn hàm `sendQueued` ở thanh trên rồi bấm **Chạy (Run)** một lần để cấp quyền (gửi email và gọi URL ngoài). Nếu Google cảnh báo "chưa xác minh": **Nâng cao** → **Đi tới ... (không an toàn)** → **Cho phép**. Lần chạy này có thể báo lỗi kết nối nếu chưa làm bước 4, không sao.
4. Trên Render thêm biến `APPS_SCRIPT_SECRET` = đúng chuỗi `SECRET` ở bước 2 (và `MAIL_FROM` = email dùng để gửi, chỉ để hiển thị). Lưu và đợi server chạy lại.
5. Trong Apps Script, bấm biểu tượng **Trình kích hoạt (đồng hồ)** → **Thêm trình kích hoạt**: hàm `sendQueued`, nguồn sự kiện **Theo thời gian**, loại **Bộ đếm phút**, **Mỗi phút**. Lưu.
6. Ô "Gửi kèm email" ở trang Sinh viên cần quan tâm sẽ dùng được. Thư gửi đi sẽ nằm trong hàng đợi và được gửi trong vòng khoảng 1 phút.

Hạn mức gửi tùy loại tài khoản (khoảng 100 người nhận/ngày với tài khoản thường, nhiều hơn với Google Workspace). Mỗi phút script lấy tối đa 20 thư. Thư lỗi được đánh dấu FAILED trong bảng `MailOutbox`, thư đã gửi là SENT. Gọi mỗi phút cũng giữ cho server Render miễn phí không ngủ.

## 2. Bật chạy tự động

Render gói miễn phí tự ngủ khi lâu không có người dùng nên không tự hẹn giờ được. Hệ thống dùng GitHub Actions gọi API mỗi giờ (file `.github/workflows/auto-reminders.yml`).

1. Tạo một chuỗi ngẫu nhiên dài: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. Render → Environment → thêm `CRON_SECRET` = chuỗi đó → deploy lại.
3. GitHub repo → Settings → Secrets and variables → Actions → New repository secret:
   - `CRON_SECRET` = cùng chuỗi trên
   - `API_URL` = địa chỉ backend, ví dụ `https://student-activity-api-xxxx.onrender.com` (không có `/api`, không có dấu `/` cuối)
4. Tab **Actions** → "Nhắc nhở tự động" → **Run workflow** để chạy thử. Kết quả trả về dạng JSON, ví dụ `{"activities":[...],"criteria":null}`.

Không đặt `CRON_SECRET` thì endpoint `/api/jobs/run` bị tắt (trả 503). Sai khóa trả 401 và được ghi vào Audit Log.

## Cách hệ thống tránh spam
- Nhắc theo hoạt động: mỗi hoạt động nhắc **một lần**, đổi giờ bắt đầu thì nhắc lại.
- Nhắc tiêu chí: mỗi sinh viên không bị nhắc lại trong **7 ngày**.
- Thông báo trong hệ thống cùng loại chưa đọc thì được cập nhật tại chỗ thay vì tạo thêm.
- Chỉ gửi cho sinh viên thật sự thuộc hoạt động đã chọn, tối đa 500 sinh viên và 30 hoạt động mỗi lần.
