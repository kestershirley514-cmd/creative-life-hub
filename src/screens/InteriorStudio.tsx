import { useRef, useState } from 'react'
import { useStore, parseCapture } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { PhotoGrid } from '../components/Photos'
import { useMedia } from '../components/Thumb'
import { domain } from '../components/ItemRow'
import { Icon } from '../components/Icon'
import { uid } from '../data/db'
import { go } from '../state/router'
import type { Item, Step } from '../data/types'

const ROOM_IDEAS = ['Living room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Home office', 'Hallway', "Kids' room"]

function RoomCard({ room }: { room: Item }) {
  const cover = room.mediaIds?.[0]
  const m = useMedia(cover ?? '', true)
  const steps = room.steps ?? []
  const done = steps.filter((s) => s.done).length
  return (
    <a className="album-card" href={`#/modules/interior/rooms/${room.id}`}>
      <span className="album-cover">
        {cover && m ? <img src={m.url} alt="" /> : (
          <span className="swatch-cover" aria-hidden="true">
            {(room.palette ?? []).slice(0, 4).map((c) => <span key={c} style={{ background: c }} />)}
            {!room.palette?.length && '🛋️'}
          </span>
        )}
      </span>
      <span className="row-title">{room.title}</span>
      <span className="row-meta">{steps.length ? `${done} of ${steps.length} steps done` : 'Just dreaming'}</span>
    </a>
  )
}

export function InteriorStudio() {
  const { items, createItem, openItem } = useStore()
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const rooms = items.filter((i) => i.place === 'interior' && i.kind === 'room' && i.status !== 'done').sort((a, b) => a.title.localeCompare(b.title))
  const loose = items.filter((i) => i.place === 'interior' && i.kind !== 'room' && !i.parentId && i.status === 'active')
  const create = async (title: string) => {
    if (!title.trim()) return
    const r = await createItem({ place: 'interior', kind: 'room', title: title.trim() })
    setNaming(false); setName('')
    go(`/modules/interior/rooms/${r.id}`)
  }
  return (
    <div className="stack">
      <PageHeader title="🛋️ Interior Studio" back="#/modules" />
      {naming ? (
        <div className="card stack-sm">
          <form className="inline-form full-w" onSubmit={(e) => { e.preventDefault(); create(name) }}>
            <input autoFocus className="input" placeholder="Which room?" aria-label="Room name" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" type="submit" disabled={!name.trim()}>Create</button>
          </form>
          <div className="chips">
            {ROOM_IDEAS.filter((r) => !rooms.some((x) => x.title === r)).map((r) => <button key={r} className="chip" onClick={() => create(r)}>{r}</button>)}
          </div>
          <button className="btn-link muted" onClick={() => setNaming(false)}>Cancel</button>
        </div>
      ) : (
        <button className="btn primary" onClick={() => setNaming(true)}><Icon name="plus" size={18} /> New room</button>
      )}
      {rooms.length ? <div className="album-grid">{rooms.map((r) => <RoomCard key={r.id} room={r} />)}</div>
        : !naming && <div className="empty"><p>Start with one room. Collect photos and colours you love — no plan needed yet.</p></div>}
      {loose.length > 0 && (
        <section className="stack-tight">
          <h2 className="label">Saved inspiration</h2>
          <ul className="list">{loose.map((i) => (
            <li key={i.id} className="row"><button className="row-main" onClick={() => openItem(i.id)}><span className="row-text"><span className="row-title">{i.title}</span>{i.url && <span className="row-meta">{domain(i.url)}</span>}</span></button></li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}

type Tab = 'board' | 'steps' | 'ideas'

export function RoomView({ id }: { id: string }) {
  const { items, openItem } = useStore()
  const room = items.find((i) => i.id === id && i.kind === 'room')
  const key = `clh.room-tab.${id}`
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(key) as Tab) ?? 'board')
  if (!room) {
    return (
      <div className="stack">
        <PageHeader title="Room" back="#/modules/interior" />
        <div className="empty"><p>This room isn't here anymore.</p><a className="btn" href="#/modules/interior">Back to Interior Studio</a></div>
      </div>
    )
  }
  const pick = (t: Tab) => { setTab(t); sessionStorage.setItem(key, t) }
  const steps = room.steps ?? []
  const next = steps.find((s) => !s.done)
  return (
    <div className="stack">
      <PageHeader title={room.title} back="#/modules/interior">
        <button className="btn-link" onClick={() => openItem(room.id)}>Edit</button>
      </PageHeader>
      {next && <p className="soft-note-box"><span className="label">Next small step</span><br />{next.text}</p>}
      <div className="tabs" role="tablist" aria-label="Room sections">
        {([['board', 'Moodboard'], ['steps', 'Steps'], ['ideas', 'Ideas & links']] as [Tab, string][]).map(([t, l]) => (
          <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="room-panel" className={tab === t ? 'on' : ''} onClick={() => pick(t)}>{l}</button>
        ))}
      </div>
      <div id="room-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'board' && <Moodboard room={room} />}
        {tab === 'steps' && <RoomSteps room={room} />}
        {tab === 'ideas' && <RoomIdeas room={room} />}
      </div>
    </div>
  )
}

function Moodboard({ room }: { room: Item }) {
  const { attachFiles, removeMedia, updateItem, showToast } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [colour, setColour] = useState('#C9A27E')
  const palette = room.palette ?? []
  const photos = room.mediaIds ?? []
  return (
    <div className="stack">
      <label className="btn primary">
        <Icon name="camera" size={18} /> Add photos
        <input ref={input} type="file" accept="image/*" multiple className="sr-only"
          onChange={async (e) => { const f = [...(e.target.files ?? [])]; if (input.current) input.current.value = ''; await attachFiles(room.id, f) }} />
      </label>
      {photos.length ? <PhotoGrid ids={photos} title={room.title} board={photos.length > 3} onRemove={(m) => removeMedia(room.id, m)} />
        : <div className="empty"><p>Add photos of the room as it is now, and pictures that inspire you.</p></div>}

      <section className="card stack-sm" aria-labelledby="pal-h">
        <h3 id="pal-h" className="label">Colours</h3>
        {palette.length > 0 && (
          <ul className="palette">
            {palette.map((c) => (
              <li key={c}>
                <span className="swatch" style={{ background: c }} aria-hidden="true" />
                <span className="small">{c.toUpperCase()}</span>
                <button className="icon-btn small" aria-label={`Remove colour ${c}`} onClick={() => {
                  updateItem(room.id, { palette: palette.filter((x) => x !== c) })
                  showToast('Colour removed', () => updateItem(room.id, { palette }))
                }}>×</button>
              </li>
            ))}
          </ul>
        )}
        <div className="row-flex">
          <label className="colour-pick">
            <input type="color" value={colour} onChange={(e) => setColour(e.target.value)} aria-label="Pick a colour" />
            <span className="small">{colour.toUpperCase()}</span>
          </label>
          <button className="btn" disabled={palette.includes(colour)} onClick={() => updateItem(room.id, { palette: [...palette, colour] })}>Add colour</button>
        </div>
      </section>
    </div>
  )
}

function RoomSteps({ room }: { room: Item }) {
  const { updateItem } = useStore()
  const steps = room.steps ?? []
  const [text, setText] = useState('')
  const save = (next: Step[]) => updateItem(room.id, { steps: next })
  return (
    <div className="stack">
      <form className="inline-form" onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        save([...steps, { id: uid(), text: text.trim(), done: false }]); setText('')
      }}>
        <input className="input" placeholder="A small step, e.g. measure the window" aria-label="Add a step" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
      </form>
      {steps.length === 0 ? (
        <div className="empty"><p>No steps yet. Small ones work best: “measure the wall”, “pick 3 paint samples”.</p></div>
      ) : (
        <ul className="steps card">
          {steps.map((s) => (
            <li key={s.id}>
              <label>
                <input type="checkbox" checked={s.done} onChange={() => save(steps.map((x) => x.id === s.id ? { ...x, done: !x.done } : x))} />
                <span className={s.done ? 'struck' : ''}>{s.text}</span>
              </label>
              <button className="icon-btn small" aria-label={`Remove step ${s.text}`} onClick={() => save(steps.filter((x) => x.id !== s.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RoomIdeas({ room }: { room: Item }) {
  const { items, createItem, openItem } = useStore()
  const [text, setText] = useState('')
  const ideas = items.filter((i) => i.parentId === room.id).sort((a, b) => b.createdAt - a.createdAt)
  return (
    <div className="stack">
      <form className="inline-form" onSubmit={async (e) => {
        e.preventDefault()
        if (!text.trim()) return
        const { title, url, tags } = parseCapture(text)
        await createItem({ place: 'interior', kind: url ? 'link' : 'idea', title: title || url || 'Idea', url, tags: tags.length ? tags : undefined, parentId: room.id })
        setText('')
      }}>
        <input className="input" placeholder="Paste a link or write an idea" aria-label="Add an idea or link" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
      </form>
      {ideas.length === 0 ? <div className="empty"><p>Shop links, Pinterest pins, a lamp you saw — keep them here.</p></div> : (
        <ul className="list">
          {ideas.map((i) => (
            <li key={i.id} className="row">
              <button className="row-main" onClick={() => openItem(i.id)}>
                <span className="row-text"><span className="row-title">{i.title}</span>{i.url && <span className="row-meta">{domain(i.url)}</span>}</span>
              </button>
              {i.url && <a className="icon-btn small" href={i.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${i.title}`}>↗</a>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
