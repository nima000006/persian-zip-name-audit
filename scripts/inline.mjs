import fs from 'node:fs/promises';
const html=await fs.readFile('dist/index.html','utf8');
let result=html;
for(const match of html.matchAll(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g)){
 const code=await fs.readFile('dist/'+match[1].replace(/^\//,''),'utf8');
 result=result.replace(match[0],()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
}
for(const match of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)){
 const css=await fs.readFile('dist/'+match[1].replace(/^\//,''),'utf8'); result=result.replace(match[0],()=>'<style>'+css+'</style>');
}
const licenses=await Promise.all(['@zip.js/zip.js','react','react-dom','scheduler'].map(async name=>name+'\n'+await fs.readFile('node_modules/'+name+'/LICENSE','utf8')));
const notice='Third-party bundled software notices\n'+licenses.join('\n\n');
await fs.writeFile('THIRD_PARTY_NOTICES.txt',notice);
result=result.replace('<!doctype html>',()=>'<\!doctype html>\n<!--\n'+notice.replaceAll('--','- -')+'\n-->');
await fs.mkdir('demo',{recursive:true}); await fs.writeFile('demo/index.html',result);
