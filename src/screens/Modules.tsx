import { StudioArt } from '../components/StudioArt'
import { t } from '../i18n'
import { useState } from 'react'
import { MODULES, placeInfo } from '../data/modules'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { ItemList } from '../components/ItemRow'
import { Icon } from '../components/Icon'
import type { ModuleId } from '../data/types'
import { SecondBrain } from './SecondBrain'
import { MemoryStudio } from './MemoryStudio'
import { TravelStudio } from './TravelStudio'
import { InteriorStudio } from './InteriorStudio'
import { RecipeStudio } from './RecipeStudio'
import { LearningStudio } from './LearningStudio'
import { EntertainmentStudio } from './EntertainmentStudio'
import { LifeStudio } from './LifeStudio'
import { PersonalAI } from './PersonalAI'
import { RhythmStudio } from './RhythmStudio'
import { MindfulStudio } from './MindfulStudio'

export function Modules() {
  const { items, settings } = useStore()
  return (
    <div className="stack">
      <PageHeader title={t("Studios")} />
      <ul className="module-grid">
        {MODULES.map((m) => {
          const n = items.filter((i) => i.place === m.id && i.status === 'active').length
          return (
            <li key={m.id}>
              <a className="module-card" href={`#/modules/${m.id}`} style={{ ['--accent' as string]: m.hue }}>
                {settings.illustrations ? <StudioArt id={m.id} /> : <span className="module-icon" aria-hidden="true">{m.icon}</span>}
                <span className="grow">
                  <span className="row-title">{m.name}</span>
                  <span className="row-meta">{m.blurb}</span>
                </span>
                {n > 0 && !settings.quiet && <span className="count" aria-label={t("{n} items", { n })}>{n}</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ModuleView({ id }: { id: string }) {
  const { items, openCapture } = useStore()
  const info = placeInfo(id as ModuleId)
  const [showLater, setShowLater] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const mine = items.filter((i) => i.place === id)
  const active = mine.filter((i) => i.status === 'active')
  const later = mine.filter((i) => i.status === 'later')
  const done = mine.filter((i) => i.status === 'done')

  if (id === 'brain') return <SecondBrain />
  if (id === 'memory') return <MemoryStudio />
  if (id === 'travel') return <TravelStudio />
  if (id === 'interior') return <InteriorStudio />
  if (id === 'recipe') return <RecipeStudio />
  if (id === 'learning') return <LearningStudio />
  if (id === 'rhythm') return <RhythmStudio />
  if (id === 'mindful') return <MindfulStudio />
  if (id === 'entertainment') return <EntertainmentStudio />
  if (id === 'life') return <LifeStudio />

  if (id === 'ai') return <PersonalAI />

  return (
    <div className="stack">
      <PageHeader title={`${info.icon} ${info.name}`} back="#/modules" art={id} />
      <p className="muted">{info.blurb}</p>
      <ItemList items={active} empty={
        <>
          <p>{t("Nothing here yet — and that's fine.")}</p>
          <button className="btn primary" onClick={() => openCapture(id as ModuleId)}><Icon name="plus" size={18} /> {t("Add the first one")}</button>
        </>
      } />
      {later.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showLater} onClick={() => setShowLater(!showLater)}>
            {t("Later (")}{later.length}) <span aria-hidden="true">{showLater ? '▴' : '▾'}</span>
          </button>
          {showLater && <ItemList items={later} empty={null} />}
        </>
      )}
      {done.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {t("Done (")}{done.length}) <span aria-hidden="true">{showDone ? '▴' : '▾'}</span>
          </button>
          {showDone && <ItemList items={done} empty={null} />}
        </>
      )}
      <p className="muted small">{t("Full {name} features arrive in a later phase. Everything you save now will carry over.", { name: info.name })}</p>
    </div>
  )
}
