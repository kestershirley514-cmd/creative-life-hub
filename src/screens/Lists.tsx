import { t } from '../i18n'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { ItemList } from '../components/ItemRow'

export function Inbox() {
  const { items, openCapture } = useStore()
  const inbox = items.filter((i) => i.place === 'inbox' && i.status === 'active')
  return (
    <div className="stack">
      <PageHeader title={t("Inbox")}>
        <a className="btn-link" href="#/later">{t("Parking lot")}</a>
      </PageHeader>
      <p className="muted">{t("Everything you capture lands here first. Sort it whenever you feel like it — open an item and choose “Move to”.")}</p>
      <ItemList items={inbox} empty={
        <>
          <p>{t("Your inbox is clear. ✨")}</p>
          <button className="btn" onClick={() => openCapture()}>{t("Capture something")}</button>
        </>
      } />
    </div>
  )
}

export function Later() {
  const { items } = useStore()
  const later = items.filter((i) => i.status === 'later')
  return (
    <div className="stack">
      <PageHeader title={t("Parking lot")} back="#/inbox" />
      <p className="muted">{t("Ideas and tasks for another time. No deadlines, no pressure — they'll wait here until you're ready.")}</p>
      <ItemList items={later} showPlace empty={<p>{t("Nothing parked. When something can wait, choose “Later”.")}</p>} />
    </div>
  )
}
