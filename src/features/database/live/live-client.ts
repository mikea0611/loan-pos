import { createClient } from '@supabase/supabase-js'
import { createLiveApi, validateLocalConfig } from './live-api'

export function connectLocal() {
  const url = String(import.meta.env.VITE_LOAN_POS_LOCAL_URL ?? '')
  const key = String(import.meta.env.VITE_LOAN_POS_LOCAL_KEY ?? '')
  validateLocalConfig(url,key,window.location.hostname,import.meta.env.DEV)
  const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}})
  return {client, api:createLiveApi((name,args) => client.rpc(name,args))}
}
