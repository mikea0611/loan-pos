import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import { Readable, type Transform } from 'node:stream'
import ExcelJS from 'exceljs'
import { excelMoney } from '../../src/features/database/integration/live-export'
import { readWorkbook } from '../../src/features/settings/utils/excel-reader.utils'

interface ZipEntry {
  path: string
  buffer: () => Promise<Buffer>
  autodrain: () => unknown
}

interface Unzipper {
  Parse: (options: { forceStream: true }) => Transform & AsyncIterable<ZipEntry>
}

// Resolve the very unzipper dependency used by ExcelJS, not an independent
// copy. Only the Node-side regression test uses this API.
const requireFromTest = createRequire(import.meta.url)
const requireFromExcelJS = createRequire(requireFromTest.resolve('exceljs'))

describe('Patched workbook dependency compatibility',()=>{
  async function workbookBuffer(){
    const workbook=new ExcelJS.Workbook()
    const sheet=workbook.addWorksheet('Fictional QA')
    sheet.addRow(['Text','Amount','Exact large amount'])
    sheet.addRow(['=1+1',excelMoney('1084.00'),excelMoney('12345678901234.56')])
    sheet.getColumn(2).numFmt='0.00'
    // Extended conditional formatting exercises ExcelJS's UUID dependency.
    sheet.addConditionalFormatting({ref:'B2:B2',rules:[{type:'dataBar',priority:1,border:true,cfvo:[{type:'min'},{type:'max'}]}]})
    return workbook.xlsx.writeBuffer()
  }

  it('round-trips a workbook while preserving strings and large decimals',async()=>{
    const buffer=await workbookBuffer()
    const loaded=new ExcelJS.Workbook()
    await loaded.xlsx.load(buffer)
    const sheet=loaded.getWorksheet('Fictional QA')!
    expect(sheet.getCell('A2').type).toBe(ExcelJS.ValueType.String)
    expect(sheet.getCell('A2').value).toBe('=1+1')
    expect(sheet.getCell('B2').value).toBe(1084)
    expect(sheet.getCell('C2').value).toBe('12345678901234.56')
    expect(sheet.getCell('B2').numFmt).toBe('0.00')
  })

  it('reads ZIP entries with patched unzipper and imports using the actual Loan POS workbook reader',async()=>{
    const buffer=await workbookBuffer()
    const bytes=Buffer.from(buffer)

    // ExcelJS's Node-only streaming WorkbookReader can encounter worksheet XML
    // before workbook.xml when relationships and shared strings precede them.
    // Its ordering-sensitive behavior is not used by Loan POS. Exercise the
    // underlying patched ZIP parser independently, without assuming entry order.
    const unzipper=requireFromExcelJS('unzipper') as Unzipper
    const parser=unzipper.Parse({forceStream:true})
    Readable.from([bytes]).pipe(parser)
    const xml=new Map<string,string>()
    const parts=new Set([
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/sharedStrings.xml',
      'xl/worksheets/sheet1.xml',
      'xl/styles.xml',
    ])
    for await(const entry of parser as AsyncIterable<ZipEntry>){
      if(parts.has(entry.path)) {
        xml.set(entry.path,(await entry.buffer()).toString('utf8'))
      } else {
        entry.autodrain()
      }
    }
    expect([...xml.keys()].sort()).toEqual([...parts].sort())
    expect(xml.get('xl/workbook.xml')).toContain('Fictional QA')
    expect(xml.get('xl/sharedStrings.xml')).toContain('12345678901234.56')
    expect(xml.get('xl/worksheets/sheet1.xml')).toContain('<v>1084</v>')

    // Test the same buffered reader used by the Settings Excel import wizard.
    const imported=await readWorkbook(new File([new Uint8Array(bytes)],'fictional-qa.xlsx'))
    expect(imported.fingerprint).toMatch(/^[a-f0-9]{64}$/)
    expect(imported.sheets).toHaveLength(1)
    expect(imported.sheets[0]).toMatchObject({
      name:'Fictional QA',
      width:3,
      rows:[
        {rowNumber:1,cells:['Text','Amount','Exact large amount']},
        {rowNumber:2,cells:['=1+1','1084','12345678901234.56']},
      ],
    })
  },15_000)
})
