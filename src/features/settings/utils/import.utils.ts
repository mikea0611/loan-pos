import { importFields } from '../types/settings.types'
import type { ColumnMapping, ExcelSheet, ImportField, ImportMode, ImportReviewRow } from '../types/settings.types'
import { requireSetting as check, methodKey } from './settings.utils'
import { isLoanDate } from '../../loans/utils/loan-calculations.utils'
const aliases:Record<ImportField,string[]>={
  name:['name','full name','borrower name','borrower'],borrowerCode:['borrower code','borrower reference'],contact:['contact','contact number','phone','mobile'],address:['address'],
  loanReference:['loan code','loan reference','account code'],principal:['principal','loan amount'],interest:['interest','agreed interest','total interest'],payable:['total payable','agreed payable'],
  paid:['total paid','total loan payments'],outstanding:['outstanding','outstanding balance','outstanding receivables'],weekly:['payment every week','weekly payment'],term:['term','months'],dueDate:['due date','first due date'],
}
export function suggestMapping(headers:string[]):ColumnMapping {
  const out:ColumnMapping={}
  for(const field of importFields) {const index=headers.findIndex(h=>aliases[field].includes(methodKey(h)));if(index>=0)out[field]=index}
  return out
}
export function parseExcelAmount(value:string):number|null {
  const clean=value.trim().replace(/^(PHP|₱)\s*/i,'')
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(clean))return null
  const n=Number(clean.replace(/,/g,'')), cents=Math.round(n*100)
  return Number.isSafeInteger(cents)&&Math.abs(cents-n*100)<0.001?cents:null
}
export interface ExistingBorrower {borrowerCode:string;fullName:string;contactNumber:string|null}
export function reviewImport(sheet:ExcelSheet,mode:ImportMode,mapping:ColumnMapping,first:number,last:number,borrowers:readonly ExistingBorrower[],loanCodes:readonly string[]):ImportReviewRow[] {
  check(Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last>=first&&last-first<5000,'Select a valid range of up to 5,000 rows.')
  check(typeof mapping.name==='number','Map a borrower name column.')
  if(mode==='legacy-loans')check(typeof mapping.principal==='number','Map the principal column.')
  const indices=Object.values(mapping)
  check(indices.every(x=>typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<sheet.width)&&new Set(indices).size===indices.length,'Invalid or repeated column mapping.')
  const names=new Set(borrowers.map(b=>methodKey(b.fullName))), codes=new Set(borrowers.map(b=>methodKey(b.borrowerCode)))
  const contacts=new Set(borrowers.map(b=>b.contactNumber?.replace(/\D/g,'')??'').filter(Boolean))
  const references=new Set(loanCodes.map(methodKey))
  const result:ImportReviewRow[]=[]
  for(const row of sheet.rows.filter(r=>r.rowNumber>=first&&r.rowNumber<=last&&r.cells.some(c=>c.trim()))) {
    const values:ImportReviewRow['values']={}
    for(const field of importFields) {const i=mapping[field];if(i!==undefined)values[field]=row.cells[i]?.trim()??''}
    const invalid:string[]=[], review:string[]=[]
    const name=methodKey(values.name??''), code=methodKey(values.borrowerCode??''), phone=(values.contact??'').replace(/\D/g,'')
    if(!name)invalid.push('Borrower name is required.')
    if(name&&names.has(name))review.push('Matching borrower name — review identity; no automatic merge.')
    if(code&&codes.has(code))review.push('Matching borrower reference.')
    if(phone&&contacts.has(phone))review.push('Matching contact number.')
    if(mode==='legacy-loans') {
      const ref=methodKey(values.loanReference??'')
      if(ref&&references.has(ref))review.push('Matching loan reference.')
      const amounts:Partial<Record<ImportField,number>>={}
      for(const field of ['principal','interest','payable','paid','outstanding','weekly'] as const) {
        const text=values[field]
        if(!text&&field!=='principal')continue
        const n=parseExcelAmount(text??'')
        if(n===null || (field==='principal'&&n<=0))invalid.push('Invalid '+field+' amount.')
        else amounts[field]=n
      }
      if(amounts.principal!==undefined&&amounts.interest!==undefined&&amounts.payable!==undefined&&amounts.principal+amounts.interest!==amounts.payable)review.push('Principal + interest differs from payable.')
      if(amounts.payable!==undefined&&amounts.paid!==undefined&&amounts.outstanding!==undefined&&amounts.payable-amounts.paid!==amounts.outstanding)review.push('Payable − paid differs from outstanding.')
      if(values.dueDate&&!isLoanDate(values.dueDate))review.push('Due date is not an unambiguous YYYY-MM-DD date.')
      if(ref)references.add(ref)
    }
    if(name)names.add(name);if(code)codes.add(code);if(phone)contacts.add(phone)
    result.push({rowNumber:row.rowNumber,raw:[...row.cells],values,status:invalid.length?'Invalid':review.length?'Review':'Ready',issues:[...invalid,...review]})
  }
  check(result.length>0,'No nonempty rows were selected.')
  return result
}
