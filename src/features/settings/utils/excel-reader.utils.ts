import type { ExcelSheet } from '../types/settings.types'
import { requireSetting as check } from './settings.utils'
import { sha256 } from './backup.utils'
export async function readWorkbook(file:File) {
  check(/\.xlsx$/i.test(file.name)&&file.size<=15*1024*1024,'Choose an XLSX workbook up to 15 MB.')
  const buffer=await file.arrayBuffer()
  const ExcelJS=(await import('exceljs')).default
  const workbook=new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  check(workbook.worksheets.length>0&&workbook.worksheets.length<=40,'Workbook must contain 1–40 worksheets.')
  let cells=0
  const sheets:ExcelSheet[]=workbook.worksheets.map(sheet=>{
    check(sheet.rowCount<=10000&&sheet.columnCount<=100,'Worksheet exceeds the 10,000-row or 100-column safety limit.')
    cells+=sheet.rowCount*sheet.columnCount
    check(cells<=500000,'Workbook exceeds 500,000 cells.')
    const rows:ExcelSheet['rows']=[]
    sheet.eachRow({includeEmpty:false},(row,rowNumber)=>{
      const values=Array.from({length:sheet.columnCount},(_,i)=>{
        const cell=row.getCell(i+1)
        const value=cell.value
        if(value instanceof Date)return value.toISOString().slice(0,10)
        if(value&&typeof value==='object'&&('formula' in value||'sharedFormula' in value)) {
          const result='result' in value?value.result:undefined
          if(result===undefined||result===null)return '[Formula has no cached result]'
          if(result instanceof Date)return result.toISOString().slice(0,10)
          return typeof result==='number'||typeof result==='string'||typeof result==='boolean'?String(result):cell.text
        }
        return cell.text
      })
      rows.push({rowNumber,cells:values})
    })
    return {name:sheet.name,rows,width:sheet.columnCount}
  })
  return {sheets,fingerprint:await sha256(buffer)}
}
