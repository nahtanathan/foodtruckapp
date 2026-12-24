// Test real derived dashboard state with native color APIs stubbed.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({stdin:{contents:`export {buildDashboardQueue,getRequirementStatus,getHighestRiskTruck} from './src/lib/compliance/index.ts'`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'stub-theme',setup(b){b.onResolve({filter:/^\.\.\/\.\.\/constants\/colors$/},()=>({path:'colors',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const colors={};'}));}}]});
const {buildDashboardQueue,getRequirementStatus,getHighestRiskTruck}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const date=(offset)=>{const d=new Date();d.setDate(d.getDate()+offset);return d.toISOString()};
const req=(id,status,extra={})=>({id,status,title:id,category:'Health Inspection',...extra});
const urgent=Array.from({length:5},(_,i)=>req('urgent'+i,'Expired',{expirationDate:date(-2)}));
const due=req('due','Complete',{expirationDate:date(12)}), rejected=req('rejected','Rejected'),missing=req('missing','Missing'),review=req('review','Needs Review'),undated=req('undated','Complete',{requiredDocumentType:'Permit',renewalIntervalDays:365});
const stale=req('stale','Complete',{dueDate:date(-20),expirationDate:date(180)}),notRelevant=req('not','Not Applicable',{expirationDate:date(-20)});
const list=[...urgent,due,rejected,missing,review,undated,stale,notRelevant];
const queue=buildDashboardQueue(list);
assert.equal(queue.total,10);assert.equal(queue.urgent.length,6);assert.equal(queue.dueSoon.length,1);assert.equal(queue.missing.length,2);assert.equal(queue.undated.length,1);assert.equal(new Set(queue.ordered.map(r=>r.id)).size,queue.ordered.length);
assert.equal(getRequirementStatus(notRelevant),'Not Applicable');assert(!queue.ordered.some(r=>r.id==='stale'||r.id==='not'));
const archived={id:'archived',active:false},active={id:'active',active:true};assert.equal(getHighestRiskTruck([archived,active],[req('a','Missing',{truckId:'archived'})],[],[]).truck.id,'active');
assert.equal(buildDashboardQueue([]).total,0);
console.log('Dashboard queue: 10 checks passed; full urgent count, no duplicate or irrelevant actions, active-unit priority.');
