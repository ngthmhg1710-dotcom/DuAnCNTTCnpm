// Hiển thị văn bản, đường dẫn http(s) tự thành liên kết bấm được (mở tab mới). Dấu câu cuối link (. , ) …) không tính vào link.
export default function Linkify({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+)/g).map((part, i) => {
        if (i % 2 === 0) return part
        const url = part.replace(/[.,;:!?)\]]+$/, '')
        return (
          <span key={i}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline break-all hover:text-blue-800">{url}</a>
            {part.slice(url.length)}
          </span>
        )
      })}
    </>
  )
}
