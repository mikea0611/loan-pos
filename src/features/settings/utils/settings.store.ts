import type { AdminState, ActivityRecord, ImportBatch, Preferences } from '../types/settings.types'
import { defaultPreferences, validatePreferences } from './settings.utils'

const storageKey='loan-pos.preferences.v1'
let preferenceStorageAvailable=true
function load(): Preferences {
  try {
    if(typeof window!=='undefined') {
      const raw=window.localStorage.getItem(storageKey)
      if(raw) { const value:unknown=JSON.parse(raw); validatePreferences(value); return value }
    }
  } catch { preferenceStorageAvailable=false }
  return defaultPreferences()
}
let state: AdminState={preferences:load(),history:[],imports:[],lastBackupAt:null}
let lastCheckpoint: File | null=null
const listeners=new Set<()=>void>()
export const getAdminState=()=>state
export const getPreferenceStorageAvailable=()=>preferenceStorageAvailable
export const getLastCheckpoint=()=>lastCheckpoint
export const subscribeAdmin=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener)}}
function publish(next: AdminState, persist=false) {
  state=next
  if(persist && typeof window!=='undefined') {
    try {window.localStorage.setItem(storageKey,JSON.stringify(next.preferences));preferenceStorageAvailable=true}
    catch {preferenceStorageAvailable=false}
  }
  for(const listener of listeners) listener()
}
function event(category: ActivityRecord['category'],action:string,reference:string,detail:string):ActivityRecord {
  return {id:crypto.randomUUID(),category,action,reference,detail,recordedAt:new Date().toISOString()}
}
export function savePreferences(preferences: Preferences, section: string) {
  validatePreferences(preferences)
  if(JSON.stringify(preferences)===JSON.stringify(state.preferences)) return
  const audit=event('Settings','Preferences updated',section,JSON.stringify({before:state.preferences,after:preferences},null,2))
  publish({...state,preferences:structuredClone(preferences),history:[audit,...state.history]},true)
}
export function noteBackup(file: File, action='Backup created') {
  lastCheckpoint=file
  const audit=event('Data & Backup',action,file.name,'Session snapshot prepared for download.')
  publish({...state,lastBackupAt:audit.recordedAt,history:[audit,...state.history]})
}
export function recordImport(batch: ImportBatch, checkpoint: File) {
  lastCheckpoint=checkpoint
  const audit=event('Data & Backup','Excel import archived',batch.reference,batch.file.name+'; '+batch.rows.length+' rows reviewed; '+batch.registered+' borrowers registered. '+batch.reason)
  publish({...state,imports:[batch,...state.imports],lastBackupAt:new Date().toISOString(),history:[audit,...state.history]})
}
export function restoreAdmin(restored: AdminState, checkpoint: File) {
  lastCheckpoint=checkpoint
  const audit=event('Data & Backup','Session restored',checkpoint.name,'Previous session preserved in a pre-restore backup. Restored history is from the selected backup.')
  publish({...restored,history:[audit,...restored.history],lastBackupAt:new Date().toISOString()},true)
}
