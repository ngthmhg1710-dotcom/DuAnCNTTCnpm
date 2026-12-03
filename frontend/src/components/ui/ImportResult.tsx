import { Modal } from './Modal'

export type ImportResultData = { created: number; updated?: number; errors: string[]; warnings?: string[] }

export default function ImportResult({ result, onClose }: { result: ImportResultData; onClose: () => void }) {
  const { created, updated, errors, warnings = [] } = result
  return (
    <Modal title="Kết quả import" onClose={onClose}>
      <div className="flex gap-3 mb-4">
        <div className="flex-1 rounded-lg bg-green-50 text-green-700 p-3 text-center">
          <div className="text-2xl font-bold">{created}</div>
          <div className="text-xs">Thêm thành công</div>
        </div>
        {updated !== undefined && (
          <div className="flex-1 rounded-lg bg-blue-50 text-blue-700 p-3 text-center">
            <div className="text-2xl font-bold">{updated}</div>
            <div className="text-xs">Cập nhật (ghi đè/bổ sung)</div>
          </div>
        )}
        <div className={`flex-1 rounded-lg p-3 text-center ${errors.length ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-500'}`}>
          <div className="text-2xl font-bold">{errors.length}</div>
          <div className="text-xs">Dòng lỗi</div>
        </div>
      </div>
      {warnings.length > 0 && (
        <ul className="text-sm text-amber-700 space-y-1 max-h-40 overflow-y-auto mb-3">
          {warnings.map(w => <li key={w}>⚠️ {w}</li>)}
        </ul>
      )}
      {errors.length > 0 && (
        <ul className="text-sm text-red-700 space-y-1 max-h-60 overflow-y-auto">
          {errors.map(e => <li key={e}>• {e}</li>)}
        </ul>
      )}
      <div className="flex justify-end pt-4">
        <button onClick={onClose} className="btn-primary">Đóng</button>
      </div>
    </Modal>
  )
}
