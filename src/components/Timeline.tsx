export interface TimelineItem {
  text: string
  meta: string
}

export default function Timeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) return <p className="muted">No activity yet.</p>
  return (
    <ol className="timeline">
      {items.map((item, i) => (
        <li key={i}>
          <span className="tl-text">{item.text}</span>
          <span className="tl-meta">{item.meta}</span>
        </li>
      ))}
    </ol>
  )
}