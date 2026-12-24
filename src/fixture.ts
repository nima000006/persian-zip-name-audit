// A classic ZIP with zero-length stored entries. Synthetic names only; no private data.
const enc = new TextEncoder();
const utf8 = (text:string) => enc.encode(text);
export type FixtureEntry = { name:Uint8Array; utf8?:boolean };
function join(parts:Uint8Array[]) {
 const result=new Uint8Array(parts.reduce((sum,p)=>sum+p.length,0)); let cursor=0;
 for(const p of parts){result.set(p,cursor);cursor+=p.length;} return result;
}
export function makeZip(entries:FixtureEntry[]):Uint8Array {
 const locals:Uint8Array[]=[]; const catalog:Uint8Array[]=[]; let offset=0;
 for(const entry of entries){
  const n=entry.name;
  const local=new Uint8Array(30); const l=new DataView(local.buffer);
  l.setUint32(0,0x04034b50,true); l.setUint16(4,20,true); l.setUint16(6,entry.utf8?2048:0,true); l.setUint16(26,n.length,true);
  const central=new Uint8Array(46); const c=new DataView(central.buffer);
  c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,entry.utf8?2048:0,true);
  c.setUint16(28,n.length,true); c.setUint32(42,offset,true);
  locals.push(local,n); catalog.push(central,n); offset+=30+n.length;
 }
 const directory=join(catalog); const end=new Uint8Array(22); const e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true); e.setUint16(8,entries.length,true); e.setUint16(10,entries.length,true); e.setUint32(12,directory.length,true); e.setUint32(16,offset,true);
 return join([...locals,directory,end]);
}
// "سلام.txt" in Windows-1256.
const legacy=new Uint8Array([0xd3,0xe1,0xc7,0xe3,0x2e,0x74,0x78,0x74]);
export function sampleZip(){
 return makeZip([
  {name:utf8('سلام.txt'),utf8:true},
  {name:legacy},
  {name:utf8('گزارش.txt')},
  {name:utf8('README.txt'),utf8:true},
  {name:utf8('readme.txt'),utf8:true},
  {name:utf8('تهران/فرم.txt'),utf8:true},
  {name:utf8('café.txt'),utf8:true},
  {name:utf8('cafe\u0301.txt'),utf8:true},
  {name:utf8('notes.md')},
  {name:utf8('../review.txt'),utf8:true}
 ]);
}
