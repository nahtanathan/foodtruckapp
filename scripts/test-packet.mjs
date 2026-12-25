// Bundle the real packet source with a controlled document preview provider.
// Tests packet selection, copy reporting, and HTML output without device APIs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const result=await build({
  stdin:{contents:`export {buildPacket,packetHtml,getEventExpiryCheck,packetEventLabel,packetDateLabel} from './src/lib/packet.ts';`,resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',write:false,external:['expo-print','expo-sharing','expo-file-system/legacy'],
  plugins:[{name:'test-native-stubs',setup(b){
    b.onResolve({filter:/^react-native$/},()=>({path:'rn',namespace:'test'}));
    b.onResolve({filter:/^\.\/documents\/offline$/},()=>({path:'preview',namespace:'test'}));
    b.onResolve({filter:/^\.\.\/\.\.\/constants\/colors$/},()=>({path:'colors',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},({path})=>{
      if(path==='rn')return {contents:"export const Platform={OS:'web'};"};
      if(path==='colors')return {contents:'export const colors={};'};
      return {contents:`export async function packetPreviews(d){
        if(d.id==='a1')return {pages:[1,2,3].map(number=>({number,src:'data:image/jpeg;base64,A'+number})),totalPages:3,isPdf:true};
        if(d.id==='b1')return {pages:[{number:1,src:'data:image/jpeg;base64,B1'}],totalPages:1,isPdf:false};
        return {pages:[],totalPages:1,isPdf:false};}`};
    });
  }}],
});
const {buildPacket,packetHtml,getEventExpiryCheck,packetEventLabel,packetDateLabel}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const req=(id,truckId,status)=>({id,truckId,status,title:'Identically named permit'});
const doc=(id,truckId,requirementId,status)=>({id,truckId,requirementId,status,isCurrent:true,title:'Identically named permit',filePath:id+'.pdf',mimeType:'application/pdf'});
const data={business:{name:'Synthetic test'},events:[],trucks:[{id:'A',name:'Truck A',active:true},{id:'B',name:'Truck B',active:true}],requirements:[req('a','A','Complete'),req('missing','A','Missing'),req('absent','A','Valid'),req('b','B','Valid')],documents:[doc('b1','B','a','Valid'),doc('a1','A','a','Expired'),doc('a2','A','absent','Valid'),doc('b1','B','b','Valid')]};
const p=buildPacket(data,{truckId:'A'});
assert.equal(p.docFor('a').id,'a1');assert.equal(p.requirements.length,3);
const html=await packetHtml(data,p);
assert.match(html,/Truck A/);assert.doesNotMatch(html,/Truck B|base64,B1/);
assert.match(html,/1 document previews included \(3 pages\)/);
assert.match(html,/Expired/);assert.match(html,/Not on file/);assert.match(html,/Preview unavailable/);assert.match(html,/Page 3 \/ 3/);
assert.doesNotMatch(html,/items ready/);
const b=await packetHtml(data,buildPacket(data,{truckId:'B'}));
assert.match(b,/Truck B/);assert.match(b,/base64,B1/);assert.doesNotMatch(b,/base64,A/);
console.log('Packet tests passed: same title/distinct trucks, mismatched document excluded, 3 pages, expired and unavailable copy labels.');

// Synthetic event date regressions; use real compliance helpers and a frozen current date.
process.env.TZ='America/Chicago';
const NativeDate=Date;
globalThis.Date=class extends NativeDate {
  constructor(...args){super(...(args.length?args:['2027-02-01T12:00:00-06:00']));}
  static now(){return new NativeDate('2027-02-01T12:00:00-06:00').getTime();}
};
try {
  const event={id:'event',name:'Synthetic April Event',startTime:'2027-04-10T10:00:00-05:00',endTime:'2027-04-11T18:00:00-05:00',assignedTruckIds:['A']};
  const fixtures=[
    ['before','2027-04-09','before'],
    ['during','2027-04-10','during'],
    ['endday','2027-04-11','during'],
    ['after','2027-04-12','after'],
    ['undated',undefined,'review'],
    ['malformed','2027-02-30','review'],
  ];
  const eventReqs=fixtures.map(([id,expiry])=>({...req(id,'A','Valid'),title:id,expirationDate:expiry,renewalIntervalDays:365}));
  const eventDocs=fixtures.map(([id,expiry])=>({...doc('event-'+id,'A',id,'Valid'),title:id+' copy',expirationDate:expiry}));
  // A manually entered date must not silently make an undated linked copy verified.
  eventReqs[4].expirationDate='2027-04-12';
  const eventData={...data,events:[event],requirements:[...eventReqs,req('other-truck','B','Valid')],documents:[...eventDocs,doc('b1','B','other-truck','Valid')]};
  const eventPacket=buildPacket(eventData,{eventId:'event'});
  for(const [id,,expected] of fixtures){
    const r=eventPacket.requirements.find(r=>r.id===id);
    assert.equal(getEventExpiryCheck(event,r,eventPacket.docFor(id)).result,expected,id);
  }
  const example=eventReqs[3],copy=eventDocs[3];
  assert.equal(getEventExpiryCheck(event,example,{...copy,expirationDate:'2027-04-13'}).result,'review','conflicting dates');
  assert.equal(getEventExpiryCheck({...event,endTime:''},example,copy).result,'review');
  assert.equal(getEventExpiryCheck({...event,endTime:event.startTime},example,copy).result,'review');
  assert.equal(getEventExpiryCheck({...event,endTime:'2027-03-31T12:00:00-05:00'},example,copy).result,'review');
  assert.equal(getEventExpiryCheck({...event,startTime:'2027-02-30T12:00:00-06:00'},example,copy).result,'review');
  assert.equal(getEventExpiryCheck(event,example,undefined).result,'after','manual expiry date only; copy shown absent');
  assert.equal(packetDateLabel('2027-04-09'),'Apr 9, 2027','date-only values should not shift to previous day');
  assert.equal(packetDateLabel('2027-02-30'),'Invalid date; review');
  assert.match(packetEventLabel(event),/Apr 10.*Apr 11/);
  const eventHtml=await packetHtml(eventData,eventPacket,false);
  assert.doesNotMatch(eventHtml,/Truck B|other-truck/);
  assert.match(eventHtml,/Checklist today/);assert.match(eventHtml,/Event expiry check/);
  const row=id=>eventHtml.match(new RegExp('<tr><td>Truck A<br/>'+id+'</td>.*?</tr>'))?.[0];
  assert.match(row('before'),/<td>Valid<\/td>.*Expires before event/);
  assert.match(row('during'),/<td>Valid<\/td>.*Expires on event day/);
  assert.match(row('endday'),/Expires on event day/);
  assert.match(row('after'),/Recorded expiry after event \(date only\)/);
  assert.match(row('undated'),/Expiry not recorded/);
  assert.match(row('malformed'),/Invalid expiry/);
  assert.match(eventHtml,/does not confirm organizer acceptance/);
  assert.doesNotMatch(html,/Event expiry check|Checklist today/);
  console.log('Event packet tests passed: before/during/end-day/after, unknown, invalid, conflicting and missing end dates; current statuses separate; unassigned truck excluded.');
}finally{globalThis.Date=NativeDate;}
