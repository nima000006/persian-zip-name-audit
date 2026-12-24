import { useRef, useState } from 'react';
import { chosenName, collisionGroups, inspectZip, type Encoding, type NameRecord } from './audit';
import { sampleZip } from './fixture';
export function App(){
 const [encoding,setEncoding]=useState<Encoding>('windows-1256');
 const [rows,setRows]=useState<NameRecord[]>([]);
 const [fileName,setFileName]=useState('');
 const [status,setStatus]=useState('Choose a local ZIP archive or load the synthetic example.');
 const [busy,setBusy]=useState(false);
 const revision=useRef(0);
 async function inspect(blob:Blob,name:string){
  const id=++revision.current;
  setBusy(true);setRows([]);setFileName(name);setStatus('Reading directory metadata…');
  try{const data=await inspectZip(blob);if(id!==revision.current)return;setRows(data);setStatus(`${data.length} entries inspected. No file contents were extracted.`);}
  catch(error){if(id===revision.current)setStatus(`Unable to inspect: ${error instanceof Error?error.message:'Unknown error'}`);}
  finally{if(id===revision.current)setBusy(false);}
 }
 const collisions=collisionGroups(rows,encoding);
 return <main>
  <header><span className="eyebrow">LOCAL • READ ONLY • CENTRAL DIRECTORY</span><h1>Persian ZIP Name Audit <span lang="fa" dir="rtl">بررسی نام فایل‌ها</span></h1><p>Compare filename bytes before choosing an extraction encoding. Never uploads, extracts or rewrites archive contents.</p></header>
  <section className="panel controls" aria-label="Archive input">
   <div><label htmlFor="archive">Select a ZIP (max 16 MiB)</label><input id="archive" type="file" accept=".zip,application/zip" disabled={busy} onChange={event=>{const f=event.target.files?.[0];if(f)void inspect(f,f.name);event.target.value='';}}/></div>
   <button disabled={busy} onClick={()=>void inspect(new Blob([sampleZip().buffer as ArrayBuffer]),'synthetic-persian-names.zip')}>Load 10-entry sample</button>
   <div><label htmlFor="encoding">Unflagged entries: candidate encoding</label><select id="encoding" value={encoding} onChange={e=>setEncoding(e.target.value as Encoding)}><option value="windows-1256">Windows-1256</option><option value="utf-8">UTF-8</option></select></div>
  </section>
  <p role="status">{status}</p>
  {fileName&&<p className="archive"><bdi>{fileName}</bdi></p>}
  {rows.length>0&&<><section className="stats" aria-label="Audit summary"><div><strong>{rows.length}</strong><span>Entries</span></div><div><strong>{rows.filter(row=>row.utf8===null).length}</strong><span>Invalid UTF-8 byte sequences</span></div><div><strong>{collisions.size}</strong><span>Entries in possible collisions</span></div></section>
  <p className="notice">UTF-8 flags take precedence. Candidate names are not guaranteed correct. Collision checks approximate case-insensitive, NFC-normalizing paths; this is not an extraction safety audit.</p>
  <section aria-label="Entry comparisons" className="entries">{rows.map(row=><article className="panel entry" key={row.id}><div className="entrytitle"><span>#{row.id} · {row.utf8Flag?'UTF-8 flagged':'Unflagged'} {row.directory?'· Directory':''}</span>{collisions.has(row.id)&&<strong className="warning">Possible collision: {collisions.get(row.id)?.map(id=>`#${id}`).join(', ')}</strong>}</div><dl>
  <div><dt>UTF-8 bytes</dt><dd><bdi>{row.utf8 ?? 'Invalid UTF-8'}</bdi></dd></div><div><dt>Windows-1256 bytes</dt><dd><bdi>{row.windows1256}</bdi></dd></div><div><dt>Candidate name</dt><dd><bdi>{chosenName(row,encoding) ?? 'No valid candidate'}</bdi></dd></div><div><dt>ZIP parser reported name</dt><dd><bdi>{row.reported}</bdi></dd></div></dl><details><summary>Original filename bytes (hex)</summary><code>{row.rawHex}</code></details>{row.notes.length>0&&<ul className="notes">{row.notes.map(note=><li key={note}>{note}</li>)}</ul>}</article>)}</section></>}
  <footer>Metadata only. No local-header validation, payload integrity check, automatic encoding detection, or extraction. ZIP64 and split archives are unsupported by this MVP.</footer>
 </main>
}
