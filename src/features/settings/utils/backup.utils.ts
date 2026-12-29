import type { BackupPayload } from '../types/settings.types'
import { object, requireSetting as check } from './settings.utils'
import { validateAdmin, validateDemoSession } from './session-validation.utils'

const FORMAT='loan-pos-demo-backup'
export const MAX_BACKUP_BYTES=50*1024*1024
const blocked=new Set(['__proto__','constructor','prototype'])
export async function sha256(data: ArrayBuffer | string) {
  const bytes=typeof data==='string'?new TextEncoder().encode(data):data
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
async function encode(value:unknown,depth=0):Promise<unknown> {
  check(depth<50,'Backup nesting exceeds limit.')
  if(value instanceof File) {
    check(value.size<=MAX_BACKUP_BYTES,'Attachment exceeds backup limit.')
    const bytes=new Uint8Array(await value.arrayBuffer())
    let binary=''
    for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return {__loanPosFile:true,name:value.name,type:value.type,lastModified:value.lastModified,base64:btoa(binary)}
  }
  if(Array.isArray(value)) return Promise.all(value.map(v=>encode(v,depth+1)))
  if(object(value)) {
    const pairs=Object.entries(value).filter(([,v])=>v!==undefined)
    check(!pairs.some(([k])=>blocked.has(k)||k==='__loanPosFile'),'Unsupported backup property.')
    return Object.fromEntries(await Promise.all(pairs.map(async ([k,v])=>[k,await encode(v,depth+1)] as const)))
  }
  check(value===null||typeof value==='string'||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value)),'Unsupported backup value.')
  return value
}
function decode(value:unknown,depth=0):unknown {
  check(depth<50,'Backup nesting exceeds limit.')
  if(Array.isArray(value)) return value.map(v=>decode(v,depth+1))
  if(object(value)) {
    check(!Object.keys(value).some(k=>blocked.has(k)),'Unsafe backup property.')
    if(value.__loanPosFile===true) {
      check(typeof value.name==='string'&&typeof value.type==='string'&&typeof value.lastModified==='number'&&typeof value.base64==='string'&&value.base64.length<=MAX_BACKUP_BYTES*2,'Invalid embedded file.')
      const binary=atob(value.base64)
      return new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],value.name,{type:value.type,lastModified:value.lastModified})
    }
    return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,decode(v,depth+1)]))
  }
  return value
}
export function backupSummary(payload:BackupPayload) {
  const {session,admin}=payload
  return {Borrowers:session.borrowers.length,Loans:session.accounts.length,Payments:session.transactions.length,Installments:session.schedules.length,'Cash ledger entries':session.finance.ledger.length,'Cash counts':session.finance.counts.length,Reminders:session.reminders.length,'Archived imports':admin.imports.length,'Admin events':admin.history.length}
}
export async function createBackup(payload:BackupPayload,createdAt=new Date().toISOString()) {
  validateDemoSession(payload.session);validateAdmin(payload.admin)
  const encoded=await encode(payload)
  const text=JSON.stringify({format:FORMAT,version:1,createdAt,sha256:await sha256(JSON.stringify({createdAt,payload:encoded})),payload:encoded})
  check(new Blob([text]).size<=MAX_BACKUP_BYTES,'Backup exceeds 50 MB. Export smaller source files before continuing.')
  return new File([text],'Loan_POS_Backup_'+createdAt.replace(/[:.]/g,'-')+'.json',{type:'application/json'})
}
export async function readBackup(file:File) {
  check(file.size<=MAX_BACKUP_BYTES,'Backup exceeds 50 MB.')
  const value:unknown=JSON.parse(await file.text())
  check(object(value)&&value.format===FORMAT&&value.version===1,'Unsupported Loan POS backup format or version.')
  check(typeof value.createdAt==='string'&&Number.isFinite(Date.parse(value.createdAt))&&typeof value.sha256==='string','Invalid backup metadata.')
  check(await sha256(JSON.stringify({createdAt:value.createdAt,payload:value.payload}))===value.sha256,'Backup checksum does not match.')
  const decoded=decode(value.payload)
  check(object(decoded),'Invalid backup payload.')
  validateDemoSession(decoded.session);validateAdmin(decoded.admin)
  const payload:BackupPayload={session:decoded.session,admin:decoded.admin}
  return {payload,createdAt:value.createdAt,summary:backupSummary(payload)}
}
export function downloadFile(file:File) {
  const url=URL.createObjectURL(file)
  const a=document.createElement('a');a.href=url;a.download=file.name
  document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
