import {chromium} from 'playwright'
import {connect} from './db.mjs'
import {createApp} from './api.mjs'
import assert from 'node:assert/strict'

const db = await connect(true)
const server = createApp(db).listen(0,'127.0.0.1')
let browser
try {
  browser = await chromium.launch({channel:'chrome'})
  const page = await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(5000)
  const click = name=>page.getByRole('button',{name,exact:true}).click()
  const fill = (name,value)=>page.locator('[name="'+name+'"]').fill(value)
  const visible = text=>page.getByText(text,{exact:true}).first().waitFor()
  await page.goto('http://127.0.0.1:'+server.address().port)
  await click('New to Sweety? Sign up')
  await fill('name','Maya')
  await fill('email','maya@example.org')
  await fill('password','Example26')
  await click('Create account')
  await visible('Add your first reading for this day.')
  for (const value of ['94','128','139','117']) {
    await click('Add reading')
    if (value==='94') {
      await click('Save reading')
      await visible('Please enter a glucose value.')
    }
    await fill('value',value)
    await click('Save reading')
    await visible(value)
  }
  await click('Edit After lunch')
  await fill('value','135')
  await click('Save reading')
  await visible('135')
  page.on('dialog',d=>d.accept())
  await click('Delete After dinner')
  await visible('Not logged')
  await page.screenshot({path:'screenshots/dashboard.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await click('Month to date')
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:'screenshots/mobile.png',fullPage:true})
  await click('Previous month')
  await visible('No readings for this period yet.')
  await click('Sign out')
  await click('New to Sweety? Sign up')
  await click('Have an account? Sign in')
  await fill('email','maya@example.org')
  await fill('password','Example26')
  await click('Sign in')
  await visible('135')
  console.log('Browser smoke test passed')
} finally {
  await browser?.close()
  server.close()
  await db.close()
}
