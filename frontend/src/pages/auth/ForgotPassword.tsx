import { Link } from 'react-router-dom'

export default function ForgotPassword() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-lg shadow-md p-7">
          <Link to="/login" className="text-slate-400 text-sm hover:text-slate-600 flex items-center gap-1 mb-5">← Quay lại</Link>
          <h2 className="text-slate-800 font-bold text-lg mb-1">Quên mật khẩu</h2>
          <p className="text-slate-600 text-sm mt-4">
            Chức năng đặt lại mật khẩu chưa được tích hợp. Vui lòng liên hệ quản trị viên để được hỗ trợ.
          </p>
        </div>
      </div>
    </div>
  )
}
