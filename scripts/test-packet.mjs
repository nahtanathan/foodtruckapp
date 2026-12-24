// Bundle the real packet source with a controlled document preview provider.
// Tests packet selection, copy reporting, and HTML output without device APIs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const result=await build({
  stdin:{contents:`export {buildPacket,packetHtml} from './src/lib/packet.ts';`,resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',write:false,external:['expo-print','expo-sharing','expo-file-system/legacy'],
  plugins:[{name:'test-native-stubs',setup(b){
    b.onResolve({filter:/^react-native$/},()=>({path:'rn',namespace:'test'}));
    b.onResolve({filter:/^\.\/documents\/offline$/},()=>({path:'preview',namespace:'test'}));
    b.onResolve({filter:/^\.\/compliance$/},()=>({path:'compliance',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},({path})=>{
      if(path==='rn')return {contents:"export const Platform={OS:'web'};"};
      if(path==='compliance')return {contents:"export const getRequirementStatus=r=>r.status; export const getDocumentStatus=d=>d.status; export const sortByPriority=r=>r;"};
      return {contents:`export async function packetPreviews(d){
        if(d.id==='a1')return {pages:[1,2,3].map(number=>({number,src:'data:image/jpeg;base64,A'+number})),totalPages:3,isPdf:true};
        if(d.id==='b1')return {pages:[{number:1,src:'data:image/jpeg;base64,B1'}],totalPages:1,isPdf:false};
        return {pages:[],totalPages:1,isPdf:false};}`};
    });
  }}],
});
const {buildPacket,packetHtml}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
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
