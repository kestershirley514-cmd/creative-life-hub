import { useEffect } from 'react'
import { StoreProvider, useStore } from './state/store'
import { useRoute } from './state/router'
import { AppShell } from './components/AppShell'
import { QuickCapture } from './components/QuickCapture'
import { ItemSheet } from './components/ItemSheet'
import { ToastHost } from './components/Toast'
import { Home } from './screens/Home'
import { Modules, ModuleView } from './screens/Modules'
import { AlbumView } from './screens/MemoryStudio'
import { TripView } from './screens/TravelStudio'
import { RoomView } from './screens/InteriorStudio'
import { RecipeView } from './screens/RecipeStudio'
import { GoalView } from './screens/LearningStudio'
import { SessionView } from './screens/MindfulStudio'
import { Inbox, Later } from './screens/Lists'
import { Settings } from './screens/Settings'
import { Data } from './screens/Data'
import { resolveLang, setLang } from './i18n'
import { LockGate } from './components/AppLock'

function ApplySettings() {
  const { settings } = useStore()
  useEffect(() => {
    const el = document.documentElement
    el.dataset.text = settings.textSize
    el.dataset.density = settings.density
    el.dataset.motion = settings.motion
    el.dataset.theme = settings.theme
  }, [settings])
  return null
}

function Screens() {
  const { ready, settings } = useStore()
  // Set the language before anything below renders text (siblings render after this, in order).
  setLang(resolveLang(settings.language))
  const route = useRoute()
  if (!ready) return <div className="loading" aria-busy="true" />
  return (
    <AppShell route={route}>
      {route.name === 'home' && <Home />}
      {route.name === 'modules' && <Modules />}
      {route.name === 'module' && <ModuleView id={route.id} />}
      {route.name === 'album' && <AlbumView id={route.id} />}
      {route.name === 'trip' && <TripView id={route.id} />}
      {route.name === 'room' && <RoomView id={route.id} />}
      {route.name === 'goal' && <GoalView id={route.id} />}
      {route.name === 'session' && <SessionView id={route.id} />}
      {route.name === 'recipe' && <RecipeView id={route.id} edit={route.edit} />}
      {route.name === 'inbox' && <Inbox />}
      {route.name === 'later' && <Later />}
      {route.name === 'settings' && <Settings />}
      {route.name === 'data' && <Data />}
    </AppShell>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <ApplySettings />
      <LockGate>
        <Screens />
        <QuickCapture />
        <ItemSheet />
      </LockGate>
      <ToastHost />
    </StoreProvider>
  )
}
