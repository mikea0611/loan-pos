import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card,CardContent,CardHeader,CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { useBorrowers } from '../../borrowers/hooks/useBorrowers'
import { usePayments } from '../../payments/hooks/usePayments'
import { borrowerSchema } from '../../borrowers/schemas/borrower.schema'
import { createDemoBorrower } from '../../borrowers/utils/borrower-registration.utils'
import { importFields } from '../types/settings.types'
import type { ColumnMapping,ExcelSheet,ImportMode,ImportBatch } from '../types/settings.types'
import { suggestMapping,reviewImport } from '../utils/import.utils'
import { createBackup,downloadFile } from '../utils/backup.utils'
import { getAdminState,recordImport } from '../utils/settings.store'
import { useAdminSettings } from '../hooks/useAdminSettings'
const steps=['Upload','Worksheet & range','Map columns','Review','Confirm']
const selectClass='h-10 w-full rounded-md border bg-background px-2 text-sm'
export default function ImportWizard() {
  const {borrowers,setBorrowers}=useBorrowers()
  const {captureSession}=usePayments()
  const admin=useAdminSettings()
  const [step,setStep]=useState(0),[file,setFile]=useState<File|null>(null),[sheets,setSheets]=useState<ExcelSheet[]>([]),[fingerprint,setFingerprint]=useState('')
  const [sheetName,setSheetName]=useState(''),[mode,setMode]=useState<ImportMode>('borrowers'),[header,setHeader]=useState(1),[first,setFirst]=useState(2),[last,setLast]=useState(2)
  const [mapping,setMapping]=useState<ColumnMapping>({}),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[register,setRegister]=useState(true),[busy,setBusy]=useState(false)
  const [archiveId,setArchiveId]=useState('')
  const sheet=sheets.find(s=>s.name===sheetName)
  const headers=sheet?.rows.find(r=>r.rowNumber===header)?.cells??[]
  const snapshot=captureSession()
  let reviewed:ReturnType<typeof reviewImport>=[]
  let error=''
  if(step>=3&&sheet){try{reviewed=reviewImport(sheet,mode,mapping,first,last,borrowers,snapshot.accounts.map(a=>a.loanCode)).map(r=>{
    if(mode!=='borrowers'||r.status!=='Ready')return r
    const parsed=borrowerSchema.safeParse({fullName:r.values.name??'',contactNumber:r.values.contact??'',address:r.values.address??'',remarks:''})
    return parsed.success?r:{...r,status:'Invalid' as const,issues:parsed.error.issues.map(i=>i.message)}
  })}catch(e){error=e instanceof Error?e.message:'Invalid mapping.'}}
  const duplicates=admin.imports.some(b=>b.fingerprint===fingerprint&&b.sheet===sheetName&&b.mode===mode&&b.firstRow===first&&b.lastRow===last)
  const ready=reviewed.filter(r=>r.status==='Ready').length
  const archive=admin.imports.find(b=>b.id===archiveId)
  function chooseSheet(s:ExcelSheet) {
    const h=s.rows[0]?.rowNumber??1
    setSheetName(s.name);setHeader(h);setFirst(h+1);setLast(s.rows.at(-1)?.rowNumber??h+1);setMapping(suggestMapping(s.rows[0]?.cells??[]))
  }
  async function load(next:File|undefined) {
    if(!next)return
    setBusy(true);setFile(null);setSheets([])
    try{const {readWorkbook}=await import('../utils/excel-reader.utils');const result=await readWorkbook(next);setFile(next);setSheets(result.sheets);setFingerprint(result.fingerprint);chooseSheet(result.sheets[0]);setStep(1)}
    catch(e){toast.error(e instanceof Error?e.message:'Unable to read workbook.')}finally{setBusy(false)}
  }
  function next() {
    if(step===1) {
      if(!sheet||!headers.length||!Number.isInteger(first)||!Number.isInteger(last)||first<=header||last<first||last>Number(sheet.rows.at(-1)?.rowNumber??0)){toast.error('Choose the header and a valid row range below it.');return}
      const suggested=suggestMapping(headers)
      if(mode==='borrowers')for(const field of importFields)if(!['name','borrowerCode','contact','address'].includes(field))delete suggested[field]
      setMapping(suggested)
    }
    if(step===2&&(!sheet||mapping.name===undefined||mode==='legacy-loans'&&mapping.principal===undefined)){toast.error('Map required columns.');return}
    if(step===3&&(error||!reviewed.length||duplicates)){toast.error(error||'Review the duplicate import or row validation.');return}
    setStep(s=>Math.min(s+1,4));setConfirmed(false)
  }
  async function commit() {
    if(!file||!sheet||!confirmed||busy||error||duplicates||!reviewed.length||!reason.trim())return
    setBusy(true)
    try {
      // All rows and financial fields are retained for review. Only clean borrower identities can be posted.
      const nextBorrowers=[...borrowers]
      let registered=0
      if(mode==='borrowers'&&register)for(const row of reviewed.filter(r=>r.status==='Ready')){
        const values=borrowerSchema.parse({fullName:row.values.name??'',contactNumber:row.values.contact??'',address:row.values.address??'',remarks:'Imported from '+file.name})
        nextBorrowers.unshift(createDemoBorrower(values,nextBorrowers,[]));registered++
      }
      const current=getAdminState()
      const checkpoint=await createBackup({session:snapshot,admin:current})
      downloadFile(checkpoint)
      const batch:ImportBatch={id:crypto.randomUUID(),reference:'IMP-'+String(current.imports.length+1).padStart(4,'0'),recordedAt:new Date().toISOString(),file,fingerprint,sheet:sheetName,mode,headerRow:header,firstRow:first,lastRow:last,mapping:{...mapping},rows:reviewed,registered,reason:reason.trim()}
      setBorrowers(nextBorrowers);recordImport(batch,checkpoint)
      setArchiveId(batch.id);setStep(0);setFile(null);setSheets([]);setConfirmed(false);setReason('')
      toast.success(batch.reference+' archived; '+registered+' borrowers registered.')
    }catch(e){toast.error(e instanceof Error?e.message:'Import could not be saved.')}finally{setBusy(false)}
  }
  return <Card><CardHeader><CardTitle>Excel import wizard</CardTitle><p className="text-sm text-muted-foreground">Preserve the original workbook, map selected fields and review discrepancies. Legacy loan amounts are staged, never posted to the ledger.</p></CardHeader><CardContent className="space-y-4">
    <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">{steps.map((label,i)=><li key={label} className={'rounded-md border p-2 '+(step===i?'border-primary bg-primary/10 font-semibold':'text-muted-foreground')}>{i+1}. {label}</li>)}</ol>
    {step===0&&<label className="space-y-2 text-sm">Original Excel workbook<Input type="file" accept=".xlsx" disabled={busy} onChange={e=>void load(e.target.files?.[0])}/></label>}
    {step===1&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Worksheet<select className={selectClass} value={sheetName} onChange={e=>{const s=sheets.find(x=>x.name===e.target.value);if(s)chooseSheet(s)}}>{sheets.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label className="text-sm">Import type<select className={selectClass} value={mode} onChange={e=>setMode(e.target.value as ImportMode)}><option value="borrowers">Borrower identities</option><option value="legacy-loans">Legacy loan review (staging only)</option></select></label>{([['Header row',header,setHeader],['First data row',first,setFirst],['Last data row',last,setLast]] as const).map(([label,value,set])=><label key={label} className="text-sm">{label}<Input type="number" min={1} value={value} onChange={e=>set(Number(e.target.value))}/></label>)}<div className="text-xs text-muted-foreground">Header preview: {headers.filter(Boolean).join(' | ')||'No header found'}</div></div>}
    {step===2&&<div className="grid gap-3 sm:grid-cols-2">{importFields.filter(f=>mode==='legacy-loans'||['name','borrowerCode','contact','address'].includes(f)).map(field=><label className="text-sm" key={field}>{field==='name'?'Borrower name *':field==='principal'?'Principal *':field}<select className={selectClass} value={mapping[field]??''} onChange={e=>{const raw=e.target.value;setMapping(m=>{const next={...m};if(raw==='')delete next[field];else next[field]=Number(raw);return next})}}><option value="">Not mapped</option>{Array.from({length:sheet?.width??0},(_,i)=><option value={i} key={i}>Column {i+1}: {headers[i]||'(blank)'}</option>)}</select></label>)}</div>}
    {step>=3&&<><p className="text-sm">{reviewed.length} rows · {ready} ready · {reviewed.filter(r=>r.status==='Review').length} review · {reviewed.filter(r=>r.status==='Invalid').length} invalid</p>{error&&<p role="alert" className="text-destructive text-sm">{error}</p>}{duplicates&&<p role="alert" className="text-destructive text-sm">This workbook, mode and range were already archived.</p>}<div className="max-h-72 overflow-auto rounded-md border"><table className="min-w-full text-sm"><thead className="sticky top-0 bg-muted"><tr>{['Row','Name','Status','Issues'].map(h=><th className="p-2 text-left" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y">{reviewed.map(r=><tr key={r.rowNumber}><td className="p-2">{r.rowNumber}</td><td className="p-2">{r.values.name}</td><td className="p-2">{r.status}</td><td className="p-2">{r.issues.join('; ')||'—'}</td></tr>)}</tbody></table></div></>}
    {step===4&&<div className="space-y-3">{mode==='borrowers'&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={register} onChange={e=>{setRegister(e.target.checked);setConfirmed(false)}}/>Register only ready new borrowers; never merge or replace existing records.</label>}<label className="text-sm">Review reason / notes (required)<Textarea value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false)}}/></label><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed the rows and understand an automatic session backup will be prepared first. All unresolved rows remain archived.</label></div>}
    {step>0&&<div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setStep(s=>s-1);setConfirmed(false)}}>Back</Button>{step<4?<Button disabled={busy} onClick={next}>Next</Button>:<Button disabled={busy||!confirmed||!reason.trim()||duplicates||!!error} onClick={()=>void commit()}>{busy?'Preparing backup…':'Confirm import'}</Button>}</div>}
    <div className="border-t pt-4 space-y-2"><h3 className="font-semibold">Archived workbooks</h3>{!admin.imports.length&&<p className="text-sm text-muted-foreground">No imported workbooks in this session.</p>}{admin.imports.map(b=><div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" key={b.id}><div className="min-w-0"><p className="break-words text-sm font-medium">{b.reference} · {b.file.name}</p><p className="text-xs text-muted-foreground">{b.sheet} · {b.rows.length} rows · {b.registered} registered</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>setArchiveId(b.id)}>Review</Button><Button size="sm" variant="outline" onClick={()=>downloadFile(b.file)}>Original XLSX</Button></div></div>)}{archive&&<div className="rounded-md border p-3 text-sm"><div className="flex justify-between gap-2"><h4 className="font-semibold">{archive.reference} · archived review</h4><Button size="sm" variant="ghost" onClick={()=>setArchiveId('')}>Close</Button></div><p>{archive.reason}</p><div className="max-h-56 overflow-auto divide-y">{archive.rows.map(r=><p className="py-2 whitespace-pre-wrap break-words" key={r.rowNumber}>Row {r.rowNumber} · {r.status} · {JSON.stringify(r.values)} {r.issues.join('; ')}</p>)}</div></div>}</div>
  </CardContent></Card>
}
