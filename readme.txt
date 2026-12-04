# Hệ thống Quản lý Hoạt động Sinh viên — full-stack

## Công nghệ
- Frontend: React.js + TypeScript + Vite, Ant Design, ECharts
- Backend: Node.js + NestJS + TypeScript, RESTful API, OAuth 2.0 / OpenID Connect (Google) + HttpOnly Session Cookie, RBAC
- Database: PostgreSQL + Prisma ORM
- Tích hợp: REST/JSON/HTTPS, OpenAPI/Swagger, API Key cho mock hệ thống bên ngoài
- Phân tích: PostgreSQL aggregation + business metrics tại backend + ECharts
- Triển khai: Docker, Docker Compose, Nginx; sẵn sàng cho VPS/Cloud

## Giới thiệu
Hệ thống giúp Khoa quản lý hoạt động sinh viên và điểm rèn luyện: cán bộ đăng hoạt động và điểm danh, sinh viên đăng ký hoặc khai báo hoạt động đã tham gia, hệ thống tự tính tiến độ theo tiêu chí và điểm rèn luyện ước tính.

Bản đang chạy: web `https://student-activity-web.vercel.app`, API `https://student-activity-api-w982.onrender.com` (Render gói miễn phí có thể mất vài chục giây để "đánh thức" lần đầu).

| Vai trò | Dùng để |
|---|---|
| Sinh viên (`STUDENT`) | Xem và đăng ký hoạt động, khai báo hoạt động ngoài Khoa, theo dõi tiêu chí và điểm |
| Cán bộ (`STAFF`) | Tạo hoạt động, điểm danh, xác minh khai báo, cấu hình tiêu chí, xem thống kê và báo cáo |
| Quản trị (`ADMIN`) | Cấp tài khoản và quyền, học kỳ, danh mục, tích hợp và đồng bộ dữ liệu từ hệ thống bên ngoài, Audit Log |

## Hướng dẫn sử dụng

### Đăng nhập
Sinh viên chọn tab **Sinh viên** và dùng đúng email đã được cấp quyền trong hệ thống; email chưa được cấp quyền sẽ bị từ chối, liên hệ quản trị để được thêm. Cán bộ và quản trị dùng tab **Admin / Cán bộ** (tên tài khoản và mật khẩu, xem mục Tài khoản dùng thử).

### Tài khoản dùng thử
Đăng nhập ở trang đăng nhập, tab **Admin / Cán bộ** (nhập tên tài khoản và mật khẩu):

| Vai trò | Tên tài khoản | Mật khẩu |
|---|---|---|
| Quản trị | `admin.it` | `Tdtu@12345` |
| Cán bộ | `staff.thu` hoặc `staff.quang` | `Tdtu@12345` |

Sinh viên **không có mật khẩu**, chỉ đăng nhập bằng tab **Sinh viên**. Cần một tài khoản Google có email trùng với email sinh viên đã được cấp quyền trong hệ thống (ví dụ `52300095@student.tdtu.edu.vn`), hoặc nhờ quản trị thêm email Google của bạn vào danh sách tài khoản với vai trò sinh viên.

> Mật khẩu trên chỉ dành cho môi trường demo. Seed tạo mật khẩu cho tài khoản mẫu theo biến `SEED_PASSWORD` (mặc định trong `.env.example`). Trước khi dùng thật, hãy đặt `SEED_PASSWORD` riêng.

### Sinh viên
Menu bên trái: Tổng quan, Hoạt động, Đã đăng ký, Đã tham gia, Khai báo, Tiêu chí, Lịch sử, Thông báo, Hồ sơ.
1. **Đăng ký hoạt động:** vào **Hoạt động**, tìm hoặc lọc (mục điểm, hình thức, học kỳ, ngày), mở hoạt động rồi bấm **Đăng ký tham gia**. Hoạt động không có nút Đăng ký là hoạt động chỉ đăng thông tin; hãy đọc nội dung và làm theo hướng dẫn (ví dụ bấm link biểu mẫu).
2. **Hủy đăng ký:** vào **Đã đăng ký** và bấm Hủy; chỉ hủy được khi hoạt động chưa bắt đầu.
3. **Điểm danh:** cán bộ điểm danh sau hoạt động; kết quả hiện ở **Đã tham gia**.
4. **Khai báo:** nếu đã tham gia mà chưa được ghi nhận (kể cả hoạt động ngoài Khoa), vào **Khai báo** để tạo khai báo kèm minh chứng. Có thể lưu nháp rồi gửi. Khi cán bộ **xác minh**, hoạt động được tính vào tiến độ tiêu chí. Nếu bị yêu cầu bổ sung thì sửa và gửi lại.
5. **Tiêu chí:** xem số lần đã tham gia trên số lần yêu cầu của từng tiêu chí (ví dụ 1/4), điểm ước tính và gợi ý hoạt động còn thiếu. Đây là điểm tham khảo, không phải điểm rèn luyện chính thức.

### Cán bộ
Menu: Tổng quan, Sinh viên, Hoạt động, Tham gia, Xác minh, Tiêu chí, Thống kê, Báo cáo, Cần chú ý, Thông báo, Gửi nhắc nhở.
1. **Tạo hoạt động** (Hoạt động → Tạo mới). Chọn hình thức:
   - **Offline · Nhập thông tin:** điền tên, địa điểm, thời gian, số lượng tối đa, đối tượng (lớp/khóa), nhắc nhở.
   - **Offline · Dán nội dung** và **Online:** dán nguyên bài đăng, tiêu đề lấy từ dòng đầu, link trong nội dung bấm được.
   - Bắt buộc chọn mục quy chế và điểm, và có **giờ kết thúc**; nếu nhập giờ bắt đầu thì thời điểm đó phải ở tương lai, còn để trống hệ thống lấy thời điểm tạo. Hết giờ kết thúc hoạt động tự chuyển "Đã kết thúc" và đóng đăng ký.
   - Công tắc **Cho sinh viên đăng ký tại hệ thống**: tắt thì sinh viên không thấy nút Đăng ký.
   - Lưu nháp để xem lại, hoặc **Công bố** để sinh viên thấy.
   - Chỉ có thể chỉnh sửa trước giờ bắt đầu và phải nhập lý do. Khi cập nhật thời gian, địa điểm hoặc đơn vị tổ chức của hoạt động đã công bố, sinh viên đã đăng ký sẽ nhận thông báo trong ứng dụng kèm lý do. Sửa hoạt động sẽ cập nhật bản ghi hiện tại, không tạo hoạt động mới.
2. **Điểm danh** (Tham gia): chọn hoạt động, đổi trạng thái từng sinh viên sang Đã tham gia hoặc Vắng, hoặc import danh sách MSSV từ file CSV. Chỉ điểm danh được khi hoạt động đã bắt đầu.
3. **Xác minh** (Xác minh): mở khai báo, kiểm tra minh chứng rồi chọn Xác minh, Yêu cầu bổ sung (kèm lý do) hoặc Từ chối (kèm lý do). Sinh viên nhận thông báo.
4. **Tiêu chí:** cấu hình tiêu chí theo học kỳ (số hoạt động cần tham gia, điểm tối đa) và xem điểm ước tính của từng sinh viên.
5. **Thống kê, Báo cáo, Cần chú ý:** biểu đồ và 5 báo cáo, lọc theo học kỳ, khóa, lớp, loại hoạt động; xuất Excel hoặc In / Lưu PDF. "Cần chú ý" liệt kê sinh viên tham gia thấp, có thể gửi nhắc nhở. Nhắc nhở tự động xem [docs/operations/EMAIL_VA_TU_DONG.md](docs/operations/EMAIL_VA_TU_DONG.md).

### Quản trị
Menu: Tài khoản, Quản lý vai trò, Học kỳ, Danh mục, Tích hợp API, Đồng bộ, Thông báo, Audit Log.
- **Tài khoản:** thêm người dùng theo email Google và gán vai trò; khóa hoặc mở khóa tài khoản.
- **Học kỳ, Danh mục:** đặt học kỳ hiện tại và các danh mục dùng khi tạo hoạt động, tiêu chí.
- **Tích hợp API → Thêm kết nối:** nhập Tên, Base URL, loại dữ liệu (sinh viên, hoạt động, tham gia, khai báo), kiểu xác thực và API key. Bấm **Test** để thử, **Đồng bộ** để kéo dữ liệu. Hệ thống bên ngoài cũng có thể tự đẩy dữ liệu bằng `POST /api/partner/ingest/<loại>` kèm header `x-api-key`.
- **Đồng bộ:** xem lịch sử, các dòng lỗi và bấm **Thử lại**. Hoạt động lấy từ hệ thống bên ngoài vào ở trạng thái nháp; cán bộ gắn mục quy chế và điểm rồi mới công bố, và phải đồng bộ hoạt động trước khi đồng bộ dữ liệu tham gia.
- **Audit Log:** nhật ký thao tác, lọc theo người dùng, đối tượng, hành động, thời gian.

### Câu hỏi thường gặp
- **Không thấy nút Đăng ký?** Hoạt động không cho đăng ký tại hệ thống, đã đóng, đã kết thúc, hoặc bạn không thuộc lớp/khóa được mở.
- **Đã tham gia nhưng chưa có điểm?** Cần cán bộ điểm danh, hoặc khai báo của bạn phải được xác minh.
- **Đăng nhập báo không có quyền?** Email Google chưa được quản trị thêm vào hệ thống.

## OAuth 2.0 / OpenID Connect
Backend cấp JWT access token (15 phút) và refresh token (7 ngày), cả hai nằm trong cookie HttpOnly. Luồng đăng nhập là:
1. Frontend chuyển người dùng tới `GET /api/auth/oauth/google`.
2. NestJS/Passport chuyển hướng sang Google OAuth 2.0.
3. Google gọi callback `GET /api/auth/oauth/google/callback`.
4. Backend kiểm tra email đã được cấp quyền trong PostgreSQL, lấy role RBAC, đặt cookie HttpOnly và chuyển về frontend (không gửi dữ liệu người dùng qua URL).
5. API dùng `SessionAuthGuard` (đọc JWT access token); frontend lấy người dùng qua `GET /api/auth/me`, chỉ giữ trong bộ nhớ, không dùng localStorage. `POST /api/auth/refresh` đổi token mới, `POST /api/auth/logout` thu hồi token.

### Cấu hình Google Cloud
Tạo OAuth 2.0 Client ID loại Web application và thêm Authorized redirect URI:
```text
http://localhost:3000/api/auth/oauth/google/callback
```

Sau đó tạo `backend/.env` từ `.env.example` và điền:
```env
OAUTH_GOOGLE_CLIENT_ID="..."
OAUTH_GOOGLE_CLIENT_SECRET="..."
OAUTH_GOOGLE_CALLBACK_URL="http://localhost:3000/api/auth/oauth/google/callback"
OAUTH_SESSION_SECRET="một-chuỗi-ngẫu-nhiên-dài"
FRONTEND_URL="http://localhost:5173"
```

Email Google phải trùng với email của user đã được cấp quyền. Trên giao diện hiện tại, sinh viên đăng nhập bằng Google; tài khoản cán bộ và quản trị dùng tên đăng nhập/mật khẩu demo ở trên.

## Chạy local
Frontend (thư mục `frontend/`):
```bash
cd frontend
npm install
npm run dev
```

Backend:
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev
```
Trước đó, từ thư mục gốc dự án, khởi động PostgreSQL bằng `docker compose up -d db`. Khi backend chạy trực tiếp trên máy, `DATABASE_URL` trong `backend/.env` cần dùng `localhost` (đã cấu hình sẵn trong `.env.example`). Docker Compose tự dùng hostname `db` cho container API.
Khi deploy bản mới có thay đổi cấu trúc dữ liệu, chạy lại `npx prisma migrate deploy` trước khi khởi động backend.

Frontend mặc định gọi `/api`; khi chạy Vite riêng, đặt `VITE_API_URL=http://localhost:3000/api`.

Swagger: `http://localhost:3000/docs`

## Docker
```bash
docker compose up --build
```
- Web: `http://localhost`
- Swagger: `http://localhost/docs`

Khi chạy Docker, đặt OAuth secrets và `FRONTEND_URL` trong environment của service `api`. Production nên dùng HTTPS để cookie session được đánh dấu Secure.

## RBAC
Role được lấy từ user nội bộ sau OAuth và không phụ thuộc role do Google gửi. Các role hiện có:
- `STUDENT`
- `STAFF`
- `ADMIN`

## Mock API hệ thống bên ngoài
```bash
curl -H "x-api-key: mock-partner-key" http://localhost:3000/api/mock/partner/students
```

### Hướng dẫn cho hệ thống bên ngoài tích hợp API

Khi hệ thống lấy dữ liệu từ hệ thống bên ngoài, quản trị tạo kết nối trong **Tích hợp API** với Base URL, loại dữ liệu và API key/Bearer token. Mỗi endpoint của hệ thống bên ngoài bắt buộc trả JSON có mảng `data`.

Các endpoint hệ thống sẽ gọi:

```text
GET <Base URL>/students
GET <Base URL>/activities
GET <Base URL>/participations
GET <Base URL>/declarations
```

Header xác thực:

```text
x-api-key: <API_KEY>
```

Hoặc:

```text
Authorization: Bearer <API_KEY>
```

**Định dạng sinh viên (`STUDENTS`)**

```json
{
  "data": [
    {
      "mssv": "52300095",
      "name": "Nguyễn Duy Minh Đăng",
      "email": "52300095@student.tdtu.edu.vn",
      "className": "23050301",
      "major": "Khoa học máy tính"
    }
  ]
}
```

- `mssv`: bắt buộc, gồm 3–30 ký tự chữ/số hoặc `.`, `_`, `-`
- `name`: bắt buộc khi MSSV chưa có trong hệ thống
- `email`, `className`, `major`: tùy chọn
- MSSV đã tồn tại sẽ được cập nhật lớp và ngành

**Định dạng hoạt động (`ACTIVITIES`)**

```json
{
  "data": [
    {
      "externalId": "DOAN-001",
      "title": "Hiến máu nhân đạo",
      "category": "Cộng đồng tình nguyện",
      "unit": "Đoàn trường",
      "location": "Hội trường A",
      "description": "Nội dung hoạt động",
      "startAt": "2026-12-15T08:00:00.000Z",
      "endAt": "2026-12-15T11:00:00.000Z",
      "capacity": 100
    }
  ]
}
```

- `externalId`: bắt buộc và là mã duy nhất ở hệ thống bên ngoài
- `title`, `startAt`: bắt buộc
- `endAt`: tùy chọn nhưng phải sau `startAt`
- `capacity`: tùy chọn, phải là số nguyên lớn hơn 0
- Hoạt động mới được tạo ở trạng thái nháp để cán bộ gắn quy chế/điểm và công bố

**Định dạng tham gia (`PARTICIPATIONS`)**

```json
{
  "data": [
    {
      "mssv": "52300095",
      "activityExternalId": "DOAN-001",
      "status": "ATTENDED"
    }
  ]
}
```

- `mssv`: bắt buộc
- `activityExternalId`: bắt buộc; có thể dùng tên thay thế `externalId`
- `status`: `REGISTERED`, `ATTENDED` hoặc `ABSENT`

**Định dạng khai báo (`DECLARATIONS`)**

```json
{
  "data": [
    {
      "code": "KB-2026-003",
      "status": "VERIFIED",
      "note": "Đã xác minh"
    }
  ]
}
```

- `code`: bắt buộc, là mã khai báo do sinh viên tạo
- `status`: `PROCESSING`, `VERIFIED`, `NEEDS_MORE_INFO` hoặc `REJECTED`
- `note`: bắt buộc khi `status` là `NEEDS_MORE_INFO` hoặc `REJECTED`

#### Hệ thống bên ngoài chủ động đẩy dữ liệu

Hệ thống bên ngoài có thể gửi dữ liệu bằng HTTP POST. Trước tiên, quản trị tạo kết nối tương ứng trong **Tích hợp API** và cấp API key cho hệ thống bên ngoài.

```text
POST <Web API>/api/partner/ingest/students
POST <Web API>/api/partner/ingest/activities
POST <Web API>/api/partner/ingest/participations
POST <Web API>/api/partner/ingest/declarations
```

Header:

```text
x-api-key: <API_KEY_DUOC_CAP>
Content-Type: application/json
```

Body áp dụng chung các định dạng trên:

```json
{
  "data": [
    {
      "mssv": "52300095",
      "name": "Nguyễn Duy Minh Đăng",
      "className": "23050301",
      "major": "Khoa học máy tính"
    }
  ]
}
```

Ví dụ gửi bằng `curl`:

```bash
curl -X POST \
  "https://student-activity-api-w982.onrender.com/api/partner/ingest/activities" \
  -H "x-api-key: API_KEY_DUOC_CAP" \
  -H "Content-Type: application/json" \
  -d '{
    "data": [
      {
        "externalId": "DOAN-001",
        "title": "Hiến máu nhân đạo",
        "category": "Cộng đồng tình nguyện",
        "unit": "Đoàn trường",
        "startAt": "2026-12-15T08:00:00.000Z",
        "endAt": "2026-12-15T11:00:00.000Z",
        "capacity": 100
      }
    ]
  }'
```

Mỗi lần đẩy tối đa 1000 bản ghi. Hệ thống lưu kết quả thành công/thất bại trong **Đồng bộ dữ liệu**; bản ghi lỗi có thể xem chi tiết và thử lại. API key sai hoặc thiếu trả HTTP `401`, API key không được cấp cho loại dữ liệu tương ứng trả HTTP `403`.

## Kiến trúc
OAuth 2.0 / OpenID Connect xử lý danh tính; session cookie HttpOnly duy trì phiên ứng dụng. `SessionAuthGuard` xác thực phiên và `RolesGuard` kiểm soát RBAC. Analytics không tách microservice: aggregation nằm trong `AnalyticsService`.

Nginx phục vụ SPA và reverse proxy `/api` sang NestJS.

UI nghiệp vụ hiện tại được giữ lại để tránh mất màn hình; các form tương tác mới dùng Ant Design và trang thống kê đã chuyển sang ECharts.
