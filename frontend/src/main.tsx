import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import App from './App'
import './index.css'

// Sau mỗi lần deploy, tên tệp JS của từng trang đổi. Tab đang mở bản cũ sẽ không tải được trang mới (lỗi tải module, trang trắng).
// Gặp lỗi đó thì tự tải lại một lần để lấy bản mới; cờ trong sessionStorage chống lặp vô hạn khi lỗi do nguyên nhân khác.
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('chunk-reloaded')) return
  sessionStorage.setItem('chunk-reloaded', '1')
  window.location.reload()
})
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('chunk-reloaded'), 10000))

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#2563eb',
          borderRadius: 8,
          fontFamily: 'Inter, system-ui, sans-serif',
        },
      }}
    >
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </React.StrictMode>,
)
