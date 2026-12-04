import type { Attachment } from '../types'

export default function EvidenceView({ attachment }: { attachment: Attachment | null }) {
  if (!attachment) return null
  return (
    <div className="evidence">
      {attachment.kind === 'video' ? (
        <video src={attachment.url} controls preload="metadata" />
      ) : (
        <a href={attachment.url} target="_blank" rel="noopener noreferrer">
          <img src={attachment.url} alt="Evidence photo attached to this complaint" />
        </a>
      )}
    </div>
  )
}