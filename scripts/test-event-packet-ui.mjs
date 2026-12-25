import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  for(const width of [320,390]){
    const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const visible=s=>page.getByText(s,{exact:true}).filter({visible:true}).last();
    const tap=async(s)=>{const el=visible(s);await el.scrollIntoViewIfNeeded();await el.click()};
    await page.goto('http://127.0.0.1:4173/');
    await tap('Continue to Dashboard with sample data');
    await tap('Settings');
    await tap('Events');
    await tap('Oak Mountain Spring Fest');
    await tap('Vendor packet to send the organizer');
    await page.getByText(/Today's status is separate from the event expiry check/).filter({visible:true}).waitFor();
    await page.getByText(/Recorded expiry after event \(date only\)|Expiry not recorded; verify if required|Expires before event|Expires on event day; verify renewal|Checklist and copy expiry differ; review/).filter({visible:true}).first().waitFor();
    await page.screenshot({path:'/tmp/permit-event-packet-'+width+'.png'});
    const popupPromise=page.waitForEvent('popup');
    await tap('Print / PDF');
    const popup=await popupPromise;
    await popup.getByRole('columnheader',{name:'Event expiry check'}).waitFor();
    assert.match(await popup.locator('body').innerText(),/does not confirm organizer acceptance/);
    assert.match(await popup.locator('body').innerText(),/Checklist today/);
    assert.equal(errors.length,0,errors.join('\n'));
    await popup.close();
    await page.close();
  }
  console.log('Event packet UI passed at 320px and 390px: real event flow, separate date checks, printable table and disclosure.');
}finally{await browser.close()}
