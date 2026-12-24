import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectZip, collisionGroups, chosenName, MAX_BYTES, MAX_ENTRIES } from '../src/audit.ts';
import { sampleZip, makeZip } from '../src/fixture.ts';
const blob=(bytes:Uint8Array)=>new Blob([bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer]);
const sample=()=>inspectZip(blob(sampleZip()));
test('reads ten central-directory entries and preserves raw legacy bytes',async()=>{
 const rows=await sample(); assert.equal(rows.length,10);
 assert.equal(rows[1].rawHex,'d3 e1 c7 e3 2e 74 78 74');
 assert.equal(rows[1].windows1256,'سلام.txt');
 assert.equal(rows[1].utf8,null);
});
test('UTF-8 flag overrides selected legacy candidate',async()=>{
 const rows=await sample(); assert.equal(rows[0].utf8Flag,true);
 assert.equal(chosenName(rows[0],'windows-1256'),'سلام.txt');
 assert.equal(chosenName(rows[2],'utf-8'),'گزارش.txt');
 assert.equal(rows[2].utf8Flag,false);
 assert.notEqual(chosenName(rows[2],'windows-1256'),'گزارش.txt');
 assert.match(rows[2].notes.join(' '),/unconfirmed/);
});
test('legacy interpretation reveals cross-encoding collision',async()=>{
 const rows=await sample(); const legacy=collisionGroups(rows,'windows-1256');
 assert.deepEqual(legacy.get(1),[1,2]); assert.deepEqual(legacy.get(2),[1,2]);
 assert.equal(collisionGroups(rows,'utf-8').has(1),false);
});
test('case-insensitive and NFC collisions are warned without changing names',async()=>{
 const rows=await sample(); const groups=collisionGroups(rows,'utf-8');
 assert.deepEqual(groups.get(4),[4,5]); assert.deepEqual(groups.get(7),[7,8]);
 assert.notEqual(rows[6].utf8,rows[7].utf8);
});
test('unsafe traversal path is displayed but not extracted',async()=>{
 const rows=await sample(); assert.match(rows[9].notes.join(' '),/Suspicious path/);
});
test('empty ZIP works and malformed file fails',async()=>{
 assert.deepEqual(await inspectZip(blob(makeZip([]))),[]);
 await assert.rejects(inspectZip(new Blob(['not a zip'])),/No valid ZIP/);
});
test('archive size cap and entry cap apply before parsing',async()=>{
 await assert.rejects(inspectZip(new Blob([new Uint8Array(MAX_BYTES+1)])),/16 MiB/);
 const tooMany=makeZip(Array.from({length:MAX_ENTRIES+1},()=>({name:new Uint8Array([0x61])})));
 await assert.rejects(inspectZip(blob(tooMany)),/inspection limit/);
});
test('false UTF-8 declaration remains invalid, never silently replaced',async()=>{
 const rows=await inspectZip(blob(makeZip([{name:new Uint8Array([0xff]),utf8:true}])));
 assert.equal(chosenName(rows[0],'windows-1256'),null);
 assert.match(rows[0].notes.join(' '),/flag set/);
});
test('filename length guard',async()=>{
 await assert.rejects(inspectZip(blob(makeZip([{name:new Uint8Array(4097).fill(0x61)}]))),/filename length/);
});
