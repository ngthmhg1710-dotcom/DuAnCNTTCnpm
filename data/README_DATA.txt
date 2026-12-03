FILE DATA - HỆ THỐNG QUẢN LÝ HOẠT ĐỘNG SINH VIÊN

1. NỘI DUNG GÓI

- database/schema.prisma: cấu trúc bảng và quan hệ PostgreSQL
- database/migrations/: lịch sử tạo cấu trúc database
- database/seed.ts: tạo dữ liệu mẫu ban đầu
- csv/sinh-vien.csv: dữ liệu sinh viên mẫu
- csv/hoat-dong.csv: dữ liệu hoạt động mẫu
- csv/tham-gia.csv: dữ liệu đăng ký và tham gia mẫu
- csv/khai-bao.csv: dữ liệu khai báo hoạt động mẫu
- csv/tai-khoan.csv: tài khoản hiển thị mẫu
- csv/mau-import-sinh-vien.csv: mẫu import sinh viên trên giao diện
- csv/mau-diem-danh.csv: mẫu import điểm danh trên giao diện


2. CÀI ĐẶT DATABASE

Khởi động PostgreSQL bằng Docker:

docker compose up -d db

Tại thư mục backend:

cd backend
npm install
copy .env.example .env
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed

Nếu chạy trên Windows và DATABASE_URL trỏ tới database Docker:

postgresql://postgres:postgres@localhost:5432/student_activity?schema=public

Sau khi chạy seed, dữ liệu mẫu sẽ được tạo trong database.
Lệnh `copy .env.example .env` cần thực hiện trong thư mục backend của source code; file `.env.example` nằm trong gói source, không nằm trong gói data này.


3. TÀI KHOẢN DEMO

Quản trị:
- Tên đăng nhập: admin.it
- Mật khẩu: Tdtu@12345

Cán bộ:
- Tên đăng nhập: staff.thu
- Mật khẩu: Tdtu@12345
- Tên đăng nhập: staff.quang
- Mật khẩu: Tdtu@12345

Sinh viên:
- Tài khoản sinh viên không dùng mật khẩu.
- Đăng nhập bằng Google với email trùng email trong dữ liệu sinh viên.
- Các MSSV mẫu có email dạng <mssv>@student.tdtu.edu.vn.

Mật khẩu demo chỉ dùng cho môi trường học tập và demo.
Khi chạy trong môi trường thật, hãy đổi SEED_PASSWORD và mật khẩu tài khoản.


4. FILE CSV

Các file CSV dùng để:
- Giải thích dữ liệu mẫu
- Import sinh viên
- Import điểm danh
- Minh họa dữ liệu khi chạy demo

File CSV không thay thế migration và seed.
Khi chạy chương trình, database vẫn được tạo từ schema và seed.


5. THÔNG TIN BẢO MẬT

Gói data không chứa:
- node_modules
- backend/.env
- JWT secret
- OAuth client secret
- API key thật
- Dữ liệu cá nhân đã thu thập ngoài phạm vi bài làm
