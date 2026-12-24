import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  for(const [width,height,scheme] of [[390,844,'light'],[320,720,'dark']]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:scheme});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:4173/');
    const start=page.getByText('Continue to Dashboard with sample data',{exact:true}).filter({visible:true}).last();await start.evaluate(el=>el.scrollIntoView({block:'center'}));await start.click();
    await page.getByText('Do this next',{exact:true}).filter({visible:true}).waitFor();
    for(const label of ['Show permits','Scan a document']){
      const b=page.getByRole('button',{name:label,exact:true}).filter({visible:true}).first();await b.waitFor();const box=await b.boundingBox();assert(box && box.y>=0 && box.y+box.height<=height && box.width>=44 && box.height>=44,`${label} not accessible above the fold (${scheme})`);
    }
    await page.screenshot({path:`/tmp/permit-dashboard-${scheme}.png`});
    await page.getByText('Settings',{exact:true}).filter({visible:true}).last().click();
    await page.getByText('Your business',{exact:true}).filter({visible:true}).waitFor();
    await page.screenshot({path:`/tmp/permit-settings-${scheme}.png`});
    assert.equal(errors.length,0,errors.join('\n'));await page.close();
  }
  console.log('Visual smoke passed: both screen sizes, quick access, settings and no JS errors.');
}finally{await browser.close()}
