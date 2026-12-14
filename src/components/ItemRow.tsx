import { useState, type ReactNode } from 'react'
import type { Item } from '../data/types'
import { placeInfo } from '../data/modules'
import { useStore } from '../state/store'
import { useOpenAnywhere } from '../state/nav'
import { Thumb } from './Thumb'

const kindLabel: Record<Item['kind'], string> = {
  thought: 'Thought', task: 'Task', idea: 'Idea', link: 'Link', photo: 'Photo', note: 'Note', document: 'Document', memory: 'Memory', album: 'Album', trip: 'Trip', journal: 'Journal', room: 'Room', recipe: 'Recipe', list: 'List', goal: 'Goal', media: 'Watch & read', bucket: 'Bucket list', project: 'Project', quote: 'Quote',
}

export const domain = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

export function ItemRow({ item, showPlace = false }: { item: Item; showPlace?: boolean }) {
  const { setStatus } = useStore()
  const open = useOpenAnywhere()
  const steps = item.steps ?? []
  const doneSteps = steps.filter((s) => s.done).length
  const done = item.status === 'done'
  return (
    <li className={`row${done ? ' is-done' : ''}`}>
      {item.kind === 'task' && (
        <button
          className={`check${done ? ' on' : ''}`}
          aria-label={done ? `Mark “${item.title}” not done` : `Mark “${item.title}” done`}
          onClick={() => setStatus(item.id, done ? 'active' : 'done')}
        >{done ? '✓' : ''}</button>
      )}
      <button className="row-main" onClick={() => open(item)}>
        {item.mediaIds?.[0] && <Thumb mediaId={item.mediaIds[0]} />}
        <span className="row-text">
          <span className="row-title">{item.title}</span>
          <span className="row-meta">
            {showPlace ? `${placeInfo(item.place).icon} ${placeInfo(item.place).name}` : kindLabel[item.kind]}
            {item.url && ` · ${domain(item.url)}`}
            {steps.length > 0 && ` · ${doneSteps} of ${steps.length} steps`}
            {item.tags?.length ? ` · ${item.tags.slice(0, 3).map((t) => '#' + t).join(' ')}` : ''}
          </span>
        </span>
      </button>
    </li>
  )
}

/** A list that never scrolls forever: shows a few, then an explicit "Show more". */
export function ItemList({ items, empty, showPlace, pageSize = 12 }: { items: Item[]; empty: ReactNode; showPlace?: boolean; pageSize?: number }) {
  const [limit, setLimit] = useState(pageSize)
  if (!items.length) return <div className="empty">{empty}</div>
  return (
    <>
      <ul className="list">
        {items.slice(0, limit).map((i) => <ItemRow key={i.id} item={i} showPlace={showPlace} />)}
      </ul>
      {items.length > limit && (
        <button className="btn ghost full" onClick={() => setLimit(limit + pageSize)}>
          Show {Math.min(pageSize, items.length - limit)} more
        </button>
      )}
    </>
  )
}
