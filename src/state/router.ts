import { useEffect, useState } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'modules' }
  | { name: 'module'; id: string }
  | { name: 'album'; id: string }
  | { name: 'trip'; id: string }
  | { name: 'room'; id: string }
  | { name: 'goal'; id: string }
  | { name: 'session'; id: string }
  | { name: 'recipe'; id: string; edit: boolean }
  | { name: 'inbox' }
  | { name: 'later' }
  | { name: 'settings' }
  | { name: 'data' }

export function parseHash(hash: string): Route {
  // A second '#' marks a spot on the page (e.g. #/settings#ai), not part of the route.
  const parts = hash.replace(/^#\/?/, '').split('#')[0].split('/').filter(Boolean)
  switch (parts[0]) {
    case 'modules':
      if (parts[1] === 'memory' && parts[2] === 'albums' && parts[3]) return { name: 'album', id: parts[3] }
      if (parts[1] === 'travel' && parts[2] === 'trips' && parts[3]) return { name: 'trip', id: parts[3] }
      if (parts[1] === 'interior' && parts[2] === 'rooms' && parts[3]) return { name: 'room', id: parts[3] }
      if (parts[1] === 'learning' && parts[2] === 'goals' && parts[3]) return { name: 'goal', id: parts[3] }
      if (parts[1] === 'mindful' && parts[2] === 's' && parts[3]) return { name: 'session', id: parts[3] }
      if (parts[1] === 'recipe' && parts[2] === 'r' && parts[3]) return { name: 'recipe', id: parts[3], edit: parts[4] === 'edit' }
      return parts[1] ? { name: 'module', id: parts[1] } : { name: 'modules' }
    case 'inbox': return { name: 'inbox' }
    case 'later': return { name: 'later' }
    case 'settings': return { name: 'settings' }
    case 'data': return { name: 'data' }
    default: return { name: 'home' }
  }
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export const go = (path: string) => { location.hash = path }
