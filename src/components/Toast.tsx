import { t } from '../i18n'
import { createPortal } from 'react-dom'
import { useStore } from '../state/store'

export function ToastHost() {
  const { toast, dismissToast } = useStore()
  // An open sheet sits in the browser's top layer; put the message inside it so Undo stays tappable.
  const sheet = toast ? document.querySelector<HTMLDialogElement>('dialog.sheet[open]') : null
  const host = (
    <div className="toast-host" role="status" aria-live="polite">
      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.message}</span>
          {toast.undo && (
            <button className="btn-link" onClick={async () => { dismissToast(); await toast.undo?.() }}>
              {t("Undo")}
            </button>
          )}
          <button className="icon-btn small" aria-label={t("Dismiss")} onClick={dismissToast}>×</button>
        </div>
      )}
    </div>
  )
  return sheet ? createPortal(host, sheet) : host
}
