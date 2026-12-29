import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card,CardContent,CardHeader,CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { usePayments } from '../../payments/hooks/usePayments'
import { createBackup,readBackup,downloadFile } from '../utils/backup.utils'
import { getAdminState,getLastCheckpoint,noteBackup,restoreAdmin } from '../utils/settings.store'
import { useAdminSettings } from '../hooks/useAdminSettings'
import { formatDateTime } from '@/utils/formatters'
export default function BackupPanel() {
  const {captureSession,restoreSession}=usePayments()
  const admin=useAdminSettings()
  const [busy,setBusy]=useState(false),[preview,setPreview]=useState<Awaited<ReturnType<typeof readBackup>>|null>(null),[confirmation,setConfirmation]=useState('')
  async function backup() {
    setBusy(true)
    try {const file=await createBackup({session:captureSession(),admin:getAdminState()});downloadFile(file);noteBackup(file);toast.success('Backup prepared. Keep the downloaded file in a secure location.')}
    catch(e){toast.error(e instanceof Error?e.message:'Backup failed.')}finally{setBusy(false)}
  }
  async function read(file:File|undefined) {
    setPreview(null);setConfirmation('')
    if(!file)return
    setBusy(true)
    try{setPreview(await readBackup(file))}
    catch(e){toast.error(e instanceof Error?e.message:'Invalid backup.')}finally{setBusy(false)}
  }
  async function restore() {
    if(!preview||confirmation!=='RESTORE'||busy)return
    setBusy(true)
    try {
      const safety=await createBackup({session:captureSession(),admin:getAdminState()})
      downloadFile(safety)
      restoreSession(preview.payload.session);restoreAdmin(preview.payload.admin,safety)
      setPreview(null);setConfirmation('');toast.success('Demo session restored. Pre-restore backup prepared.')
    }catch(e){toast.error(e instanceof Error?e.message:'Restore failed.')}finally{setBusy(false)}
  }
  return <Card><CardHeader><CardTitle>Backup and restoration</CardTitle><p className="text-sm text-muted-foreground">A full session snapshot includes borrower records, loans, payments, allocations, reminders, ledger, cash counts, settings, import archives and embedded demo attachments.</p></CardHeader><CardContent className="space-y-4">
    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Backup files are not encrypted. They may contain personal and financial information. Store them privately and restore only trusted files. A checksum detects accidental corruption, not malicious changes.</p>
    <div className="flex flex-wrap items-center gap-2"><Button disabled={busy} onClick={()=>void backup()}>Create full backup</Button><Button disabled={busy||!getLastCheckpoint()} variant="outline" onClick={()=>{const file=getLastCheckpoint();if(file)downloadFile(file)}}>Download last checkpoint</Button></div>
    <p className="text-xs text-muted-foreground">Last prepared backup: {admin.lastBackupAt?formatDateTime(admin.lastBackupAt):'None'}</p>
    <div className="border-t pt-4 space-y-3"><label className="space-y-1 text-sm">Restore from backup (.json)<Input type="file" accept=".json,application/json" disabled={busy} onChange={e=>void read(e.target.files?.[0])}/></label>
      {preview&&<div className="space-y-3 rounded-md border p-3"><p className="font-semibold">Restore preview · {formatDateTime(preview.createdAt)}</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(preview.summary).map(([k,v])=><div key={k}><p className="text-xs text-muted-foreground">{k}</p><p className="font-semibold">{v}</p></div>)}</div><p className="text-sm text-destructive">Restoration replaces the current demo session with this snapshot. A pre-restore backup is created first.</p><label className="text-sm">Type RESTORE to confirm<Input value={confirmation} autoComplete="off" onChange={e=>setConfirmation(e.target.value)}/></label><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setPreview(null);setConfirmation('')}}>Cancel</Button><Button variant="destructive" disabled={busy||confirmation!=='RESTORE'} onClick={()=>void restore()}>Restore demo session</Button></div></div>}
    </div>
  </CardContent></Card>
}
