import {chromium} from '@playwright/test';
const browser=await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
let bad=[];page.on('pageerror',err=>bad.push(err.message));
async function tap(text,exact=false){const target=page.getByText(text,{exact}).filter({visible:true}).last();await target.scrollIntoViewIfNeeded();const box=await target.boundingBox();if(!box)throw Error('No box '+text);await page.mouse.click(box.x+box.width/2,box.y+box.height/2);await page.waitForTimeout(400);}
try{
  await page.goto('http://127.0.0.1:4173/');
  await tap('Continue to Dashboard');
  await tap('Details',true);
  await page.getByLabel('Estimated permit fee in dollars',{exact:true}).filter({visible:true}).fill('100.05');
  await tap('Save fee estimate');
  await page.getByText('Next fee estimate: $100.05',{exact:false}).filter({visible:true}).waitFor();
  await page.getByLabel('Go back').filter({visible:true}).last().click();
  await tap('Settings',true);
  await page.getByText('$100.05 in entered estimates',{exact:true}).filter({visible:true}).waitFor();
  if(await page.getByText('Permit Tracker Pro',{exact:true}).filter({visible:true}).count())throw Error('Billing leaked into disabled demo');
  await page.getByText('$100.05 in entered estimates',{exact:true}).filter({visible:true}).evaluate(element=>element.scrollIntoView({block:'center'}));
  await page.screenshot({path:'/tmp/permit-budget-smoke.png'});
  const packetButton=page.getByRole('button',{name:/Inspection packet/}).filter({visible:true}).last();
  await packetButton.evaluate(element=>element.scrollIntoView({block:'center'}));
  await packetButton.click();
  await page.getByText(/checklist entries • \d+ linked documents/).filter({visible:true}).waitFor();
  await page.screenshot({path:'/tmp/permit-packet-smoke.png'});
  if(bad.length)throw Error(bad.join('\n'));
  console.log('Web demo smoke passed: fee entry, aggregate, disabled checkout, packet headline.');
}finally{await browser.close();}
