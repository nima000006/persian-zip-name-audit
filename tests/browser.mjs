import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});
try {
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},offline:true});
  const page=await context.newPage(); const errors=[];const outside=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))outside.push(req.url());});
  await page.goto(pathToFileURL(resolve('demo/index.html')).href);
  await page.getByRole('button',{name:'Load 10-entry sample'}).click();
  await page.getByRole('status').filter({hasText:'10 entries inspected'}).waitFor();
  assert.equal(await page.locator('.entry').count(),10);
  assert.equal(await page.locator('.warning').count(),6);
  await page.getByLabel('Unflagged entries: candidate encoding').selectOption('utf-8');
  assert.equal(await page.locator('.warning').count(),4);
  assert.equal(await page.locator('.entry').nth(1).locator('dd').nth(2).innerText(),'No valid candidate');
  assert.match(await page.locator('.entry').nth(2).locator('dd').nth(2).innerText(),/گزارش/);
  await page.locator('.entry').nth(1).locator('summary').click();
  assert.equal(await page.locator('.entry').nth(1).locator('code').innerText(),'d3 e1 c7 e3 2e 74 78 74');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
  await page.getByLabel('Select a ZIP (max 16 MiB)').setInputFiles({name:'invalid.zip',mimeType:'application/zip',buffer:Buffer.from('bad')});
  await page.getByRole('status').filter({hasText:'No valid ZIP'}).waitFor();
  assert.equal(await page.locator('.entry').count(),0);
  assert.deepEqual(errors,[]); assert.deepEqual(outside,[]);
  console.log(`PASS file:// offline ${width}px, sample, encoding switch, raw bytes, no overflow, invalid ZIP, zero network/JS errors`);
  await context.close();
 }
 console.log('Browser:',browser.version());
} finally { await browser.close(); }
