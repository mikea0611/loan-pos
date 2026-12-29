import { useSyncExternalStore } from 'react'
import { getAdminState, subscribeAdmin } from '../utils/settings.store'
export function useAdminSettings() {
  return useSyncExternalStore(subscribeAdmin,getAdminState,getAdminState)
}
