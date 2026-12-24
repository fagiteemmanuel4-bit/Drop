'use strict';
const {createReceiver}=require('../engine/server.cjs');
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert'),vm=require('vm');
const [pfx,apk,page,root]=process.argv.slice(2);
const dir=fs.mkdtempSync(path.join(root,'bootstrap-test-'));
const r=createReceiver({pfx:fs.readFileSync(pfx).toString('base64'),vaultKey:crypto.randomBytes(32).toString('base64'),
 code:'0123456789abcdef',state:dir,folder:dir,name:'Test',advertise:false,apkPath:apk,bootstrapFile:page,bootstrapPort:0});
(async()=>{
 await r.listen(0);assert(r.bootstrapReady());const base='http://127.0.0.1:'+r.bootstrapAddress().port;
 try{
  const hash=crypto.createHash('sha256').update(fs.readFileSync(apk)).digest('hex');
  let res=await fetch(base+'/#0123456789abcdef.'+'A'.repeat(43)),html=await res.text();
  assert.equal(res.status,200);assert(html.includes(hash));assert(!html.includes('0123456789abcdef'));
  res=await fetch(base+'/Drop-Android.apk');assert.equal(res.status,200);
  assert.equal(crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex'),hash);
  res=await fetch(base+'/Drop-Android.apk',{method:'HEAD'});assert.equal(Number(res.headers.get('content-length')),fs.statSync(apk).size);
  assert.equal((await fetch(base+'/identity.dpapi')).status,404);
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1],fragment='0123456789abcdef.'+'A'.repeat(43);
  function run(search){
   let clicked=0,open={hidden:true},download={click:()=>clicked++},intro={};
   let location={hash:'#'+fragment,search,origin:base,hostname:'127.0.0.1'},storage=new Map();
   let context={location,navigator:{userAgent:'Android Chrome'},URLSearchParams,
    document:{hidden:false,getElementById:id=>({open,download,intro}[id])},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:f=>f()};
   vm.runInNewContext(script,context);return {open,location,clicked};
  }
  let a=run('');assert(a.open.href.startsWith('intent://pair/127.0.0.1/47832/0123456789abcdef/'));
  assert(a.location.href.includes('browser_fallback_url='));
  assert.equal(run('?install=1').clicked,1);
  console.log('PASS local setup page, APK integrity, restricted routes and pairing fallback');
 }finally{r.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
