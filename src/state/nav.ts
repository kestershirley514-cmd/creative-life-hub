import { useStore } from './store'
import { go } from './router'
import type { Item } from '../data/types'

/** Opens an item where it lives: trips, albums, rooms and recipes have their own page; the rest open in a sheet. */
export function useOpenAnywhere() {
  const { openItem } = useStore()
  return (i: Item) => {
    if (i.kind === 'trip') go(`/modules/travel/trips/${i.id}`)
    else if (i.kind === 'album') go(`/modules/memory/albums/${i.id}`)
    else if (i.kind === 'room') go(`/modules/interior/rooms/${i.id}`)
    else if (i.kind === 'recipe') go(`/modules/recipe/r/${i.id}`)
    else if (i.kind === 'goal' && i.place === 'learning') go(`/modules/learning/goals/${i.id}`)
    else if (i.kind === 'journal' && i.parentId) { go(`/modules/travel/trips/${i.parentId}`); openItem(i.id) }
    else openItem(i.id)
  }
}
