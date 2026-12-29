import { test, expect, type Page } from '@playwright/test'

const email = process.env.LP_QA_OWNER_EMAIL
const password = process.env.LP_QA_OWNER_PASSWORD

async function signIn(page: Page) {
  if (!email || !password) throw new Error('Use scripts/Test_Phase11_Browser.ps1 to supply local test credentials securely.')
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'Owner sign in'})).toBeVisible()
  await page.getByLabel('Email',{exact:true}).fill(email)
  await page.getByLabel('Password',{exact:true}).fill(password)
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Dashboard',level:1})).toBeVisible({timeout:30_000})
}

test.beforeEach(async({page})=>{
  // The live browser suite must not mutate business records or call hosted APIs.
  await page.route('**/*',async route=>{
    const req=route.request()
    const url=new URL(req.url())
    if(url.origin==='http://127.0.0.1:5191') return route.continue()
    if(!['http://127.0.0.1:54321','http://localhost:54321'].includes(url.origin)) return route.abort()
    if(req.method()==='OPTIONS') return route.continue()
    if(req.method()==='POST' && ['/auth/v1/token','/auth/v1/logout'].includes(url.pathname)) return route.continue()
    if(req.method()==='GET' && url.pathname==='/auth/v1/user') return route.continue()
    if(req.method()==='POST' && ['/rest/v1/rpc/lp_is_owner','/rest/v1/rpc/lp_workspace_snapshot'].includes(url.pathname)) return route.continue()
    return route.abort()
  })
})

test('private routes require explicit owner sign-in',async({page})=>{
  await page.goto('/borrowers')
  await expect(page.getByRole('heading',{name:'Owner sign in'})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Borrowers',level:1})).toHaveCount(0)
})

test('real owner session and all original desktop routes; no business writes',async({page})=>{
  await signIn(page)
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.name)) // never copy data into logs
  const routes=[
    ['Borrowers','Borrowers'],['Loans','Loans'],['Collections','Collections'],
    ['Payments','Payments'],['Capital & Cash Flow','Capital & Cash Flow'],
    ['Reports','Reports & Analytics'],['Settings','Settings'],['Dashboard','Dashboard'],
  ]
  for(const [navigation,heading] of routes){
    await page.getByRole('link',{name:navigation,exact:true}).first().click()
    await expect(page.getByRole('heading',{name:heading,level:1})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Workspace temporarily unavailable'})).toHaveCount(0)
  }
  const snapshot=page.waitForResponse(response=>response.url().endsWith('/rest/v1/rpc/lp_workspace_snapshot')&&response.ok())
  await page.getByRole('button',{name:'Refresh',exact:true}).click()
  await snapshot
  await expect(page.getByRole('heading',{name:'Dashboard',level:1})).toBeVisible()
  expect(errors).toEqual([])

  // Open the original quick action, verify explicit review gate, and cancel.
  await page.getByRole('button',{name:'Add Borrower',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Register borrower'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Review before saving'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Confirm and save'})).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button',{name:'Sign out',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Owner sign in'})).toBeVisible()
  await page.goto('/payments')
  await expect(page.getByRole('heading',{name:'Owner sign in'})).toBeVisible()
})

test('mobile and tablet keep navigation usable; reload clears owner view',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await signIn(page)
  for(const width of [390,768]){
    await page.setViewportSize({width,height:844})
    await page.getByRole('button',{name:'Open navigation menu'}).click()
    await expect(page.getByRole('dialog',{name:'Navigation Menu'})).toBeVisible()
    await page.getByRole('dialog',{name:'Navigation Menu'}).getByRole('link',{name:'Borrowers',exact:true}).click()
    await expect(page.getByRole('heading',{name:'Borrowers',level:1})).toBeVisible()
    await expect(page.getByRole('dialog',{name:'Navigation Menu'})).toHaveCount(0)
    // Guard against document-level horizontal overflow (tables can scroll internally).
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2)
    expect(overflow).toBe(false)
  }
  await page.reload()
  await expect(page.getByRole('heading',{name:'Owner sign in'})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Borrowers',level:1})).toHaveCount(0)
})
