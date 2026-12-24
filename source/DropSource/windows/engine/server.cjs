'use strict';
const https=require('https'),http=require('http'),fs=require('fs'),fsp=fs.promises,path=require('path');
const crypto=require('crypto'),dgram=require('dgram'),readline=require('readline');
const {once}=require('events');
const {Transform}=require('stream'),{pipeline}=require('stream/promises');
const idPattern=/^[a-f0-9]{32}$/;
function equal(a,b){let x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&crypto.timingSafeEqual(x,y);}
function createReceiver(config,emit=()=>{}){
 const {pfx,code,state}=config;let folder=config.folder;
 const vault=path.join(state,'devices.enc'),key=Buffer.from(config.vaultKey,'base64');
 let devices={},trusted={},sessionDevices={};const active=new Set(),retries=new Set(),requests=new Map();let attempts=0,reset=Date.now();
 fs.mkdirSync(path.join(state,'partial'),{recursive:true});fs.mkdirSync(path.join(state,'receipts'),{recursive:true});
 if(fs.existsSync(vault)){
  let b=fs.readFileSync(vault),dec=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  dec.setAuthTag(b.subarray(12,28));devices=JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]).toString());
 }
 function save(){
  const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);
  const data=Buffer.concat([c.update(JSON.stringify({devices,trusted})),c.final()]);
  fs.writeFileSync(vault+'.tmp',Buffer.concat([iv,c.getAuthTag(),data]));fs.renameSync(vault+'.tmp',vault);
  emit({type:'devices',devices});
 }
 if(Object.hasOwn(devices,'devices')&&typeof devices.devices==='object'){
  trusted=devices.trusted||{};devices=devices.devices;
 }
 function reply(res,status,body={},headers={}){
  if(res.destroyed)return;
  const b=res.req.method==="HEAD"?Buffer.alloc(0):Buffer.from(JSON.stringify(body));res.writeHead(status,{'Content-Type':'application/json','Content-Length':b.length,'Connection':'close',...headers});res.end(b);
 }
 const server=https.createServer({pfx:Buffer.from(pfx,'base64'),passphrase:'drop',minVersion:'TLSv1.2'},async(req,res)=>{
  let info=null,k=null,handle=null,owned=false;
  try{
   const h=req.headers,route=req.url;
   if(route==='/access/request'&&req.method==='POST'){
    for(const [id,r] of requests)if(r.expires<Date.now())requests.delete(id);
    if(Date.now()-reset>60000){attempts=0;reset=Date.now();}
    if(++attempts>60||requests.size>=32)return reply(res,429);
    const name=Buffer.from(h['x-device']||'','base64').toString('utf8').slice(0,120)||'Android';
    const secret=h['x-device-key']||'';
    if(!/^[A-Za-z0-9_-]{43}$/.test(secret))return reply(res,400);
    const key=crypto.createHash('sha256').update(secret).digest('hex');
    if(trusted[key]&&devices[trusted[key]])return reply(res,200,{token:trusted[key],name:config.name});
    const id=crypto.randomBytes(24).toString('hex');
    requests.set(id,{name,key,expires:Date.now()+120000,status:'pending'});
    emit({type:'approval',id,name});
    return reply(res,200,{request:id});
   }
   if(route.startsWith('/access/status/')&&req.method==='GET'){
    const id=route.slice(15),r=requests.get(id);
    if(!r||r.expires<Date.now()){requests.delete(id);return reply(res,404);}
    if(r.status==='denied'){requests.delete(id);return reply(res,403);}
    if(r.status==='allowed')return reply(res,200,{token:r.token,name:config.name});
    return reply(res,202,{});
   }
   if(route==='/pair'&&req.method==='POST'){
    if(Date.now()-reset>60000){attempts=0;reset=Date.now();}
    if(++attempts>20||!equal(h['x-code'],code))return reply(res,403);
    const name=Buffer.from(h['x-device']||'','base64').toString('utf8').slice(0,120);
    const token=crypto.randomBytes(32).toString('base64');devices[token]=name||'Android';save();
    return reply(res,200,{token,name:config.name});
   }
   const token=(h.authorization||'').startsWith('Bearer ')?h.authorization.slice(7):'';
   if(!Object.hasOwn(devices,token)&&!Object.hasOwn(sessionDevices,token))return reply(res,403);
   if(route.startsWith('/retry/')&&req.method==='GET'){
    const id=route.slice(7),requested=retries.delete(token+id);return reply(res,200,{retry:requested});
   }
   if(!route.startsWith('/file/'))return reply(res,404);
   const id=route.slice(6);if(!idPattern.test(id))return reply(res,400);
   k=crypto.createHash('sha256').update(token).digest('base64url')+'_'+id;
   const incoming=path.join(folder,'.drop-incoming');
   const part=path.join(incoming,k+'.part'),meta=part+'.json',receipt=path.join(state,'receipts',k);
   const sizeOf=async p=>{try{return (await fsp.stat(p)).size;}catch(e){if(e.code==='ENOENT')return 0;throw e;}};
   if(req.method==='HEAD'){
    let complete=fs.existsSync(receipt),offset=complete?Number(await fsp.readFile(receipt,'utf8')):await sizeOf(part);
    return reply(res,200,{}, {'X-Offset':offset,'X-Complete':complete?'1':'0'});
   }
   if(req.method!=='POST')return reply(res,405);
   if(active.has(k))return reply(res,409);active.add(k);owned=true;
   if(fs.existsSync(receipt))return reply(res,200);
   const name=Buffer.from(h['x-name']||'','base64').toString('utf8');
   const size=Number(h['x-size']),offset=Number(h['x-offset']),total=Number(h['x-total']),batch=h['x-batch'];
   if(!name||name.length>240||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)||
    !Number.isSafeInteger(size)||size<0||!Number.isSafeInteger(offset)||offset<0||offset>size||
    Number(h['content-length'])!==size-offset||!idPattern.test(batch||'')||!Number.isInteger(total)||total<1||total>10000)
     return reply(res,400);
   const identity=JSON.stringify([name,size]);
   if(fs.existsSync(meta)&&await fsp.readFile(meta,'utf8')!==identity)return reply(res,409);
   await fsp.mkdir(incoming,{recursive:true});
   await fsp.writeFile(meta,identity);
   handle=await fsp.open(part,'a+');
   if((await handle.stat()).size!==offset){await handle.close();handle=null;return reply(res,409);}
   info={type:'transfer',Token:token,id,Name:name,Done:offset,Size:size,Batch:batch,Total:total,Status:'start',Reason:''};emit(info);
   let last=offset;
   await handle.close();handle=null;
   let lastTime=Date.now();
   const meter=new Transform({transform(chunk,encoding,cb){
    if(info.Done+chunk.length>size)return cb(Error('File exceeds declared size'));
    info.Done+=chunk.length;
    if(Date.now()-lastTime>=100){last=info.Done;lastTime=Date.now();emit({...info,Status:'progress'});}
    cb(null,chunk);
   }});
   await pipeline(req,meter,fs.createWriteStream(part,{flags:'a',highWaterMark:1048576}));
   if(info.Done!==size)throw Error('Connection lost');
   await fsp.mkdir(folder,{recursive:true});
   // Hard links avoid copying on the same volume. Exclusive copy handles other volumes.
   let dest=path.join(folder,name),n=1;
   while(true){try{
     try{await fsp.link(part,dest);}catch(e){if(!['EXDEV','EPERM','EACCES','ENOTSUP'].includes(e.code))throw e;await fsp.copyFile(part,dest,fs.constants.COPYFILE_EXCL);}
     break;
    }catch(e){if(e.code!=='EEXIST')throw e;let ext=path.extname(name);dest=path.join(folder,name.slice(0,name.length-ext.length)+' ('+(n++)+')'+ext);}}
   await fsp.writeFile(receipt,String(size));await fsp.unlink(part);await fsp.unlink(meta);
   emit({...info,Status:'success'});reply(res,200);
  }catch(e){
   if(info){
    let reason=e.code==='ENOSPC'?'Not enough disk space.':
     e.code==='ECONNRESET'||e.message==='aborted'||e.message==='Connection lost'?'Connection lost. Reconnect and retry.':
     e.code==='EACCES'||e.code==='EPERM'?'Windows could not write to the download folder.':e.message||'Transfer failed';
    emit({...info,Status:'failed',Reason:reason});
   }
   if(!res.destroyed&&!res.headersSent)reply(res,500);
  }finally{if(handle)try{await handle.close();}catch{}if(owned)active.delete(k);}
 });
 // The bootstrap service exposes only the bundled APK and a self-contained page.
 // Pairing secrets live in the QR URL fragment and are never sent in HTTP requests.
 let bootstrap=null,bootstrapReady=false;
 if(config.apkPath&&config.bootstrapFile&&fs.existsSync(config.apkPath)&&fs.existsSync(config.bootstrapFile)){
  const apkHash=crypto.createHash('sha256').update(fs.readFileSync(config.apkPath)).digest('hex');
  const page=fs.readFileSync(config.bootstrapFile,'utf8').replaceAll('__APK_SHA256__',apkHash);
  bootstrap=http.createServer((req,res)=>{
   const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"};
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,headers);res.end();return;}
   if(req.url.split('?')[0]==='/'){
    res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'});res.end(req.method==='HEAD'?'':page);return;
   }
   if(req.url==='/Drop-Android.apk'){
    const stat=fs.statSync(config.apkPath);
    res.writeHead(200,{...headers,'Content-Type':'application/vnd.android.package-archive',
     'Content-Disposition':'attachment; filename="Drop-Android.apk"','Content-Length':stat.size});
    if(req.method==='HEAD')res.end();else fs.createReadStream(config.apkPath).on('error',()=>res.destroy()).pipe(res);
    return;
   }
   res.writeHead(404,headers);res.end();
  });
  bootstrap.on('error',()=>{bootstrapReady=false;});
 }
 server.requestTimeout=0;server.headersTimeout=15000;server.keepAliveTimeout=1000;
 server.on('clientError',(_,socket)=>socket.destroy());
 const udp=dgram.createSocket('udp4');udp.on('error',()=>{});
 const search=dgram.createSocket('udp4');search.on('error',()=>{});
 search.on('message',(msg,peer)=>{
  if(msg.toString()==='DROP-SEARCH-1'){
   const data=Buffer.from('DROP-FOUND-1 '+(server.address()?.port||47832)+' '+config.name);
   search.send(data,peer.port,peer.address,()=>{});
  }
 });
 let timer;
 function advertise(port){
  udp.bind(0,()=>{try{udp.setBroadcast(true);}catch{}
   const send=()=>{let b=Buffer.from('DROP1 '+port+' '+config.name);udp.send(b,47831,'255.255.255.255',()=>{});};
   send();timer=setInterval(send,2000);timer.unref();
  });
 }
 return {server,listen(port=47832){return new Promise((resolve,reject)=>{
  server.once('error',reject);server.listen(port,'0.0.0.0',async()=>{server.removeListener('error',reject);
   if(bootstrap)await new Promise(done=>{
    bootstrap.once('error',()=>done());bootstrap.listen(config.bootstrapPort===undefined?47833:config.bootstrapPort,'0.0.0.0',()=>{bootstrapReady=true;done();});
   });
   if(config.advertise!==false){advertise(server.address().port);search.bind(47834,'0.0.0.0',()=>{try{search.addMembership('239.255.77.77');}catch{}});}resolve(server.address().port);
  });
 });},command(m){
  if(m.op==='folder')folder=m.folder;
  if(m.op==='retry')retries.add(m.token+m.id);
  if(m.op==='revoke'){delete devices[m.token];for(const k of Object.keys(trusted))if(trusted[k]===m.token)delete trusted[k];save();}
  if(m.op==='approval'){
   const r=requests.get(m.id);if(!r||r.status!=='pending'||r.expires<Date.now())return;
   if(m.choice==='deny'){r.status='denied';return;}
   r.token=crypto.randomBytes(32).toString('base64');r.status='allowed';
   if(m.choice==='always'){devices[r.token]=r.name;trusted[r.key]=r.token;save();}
   else sessionDevices[r.token]=r.name;
  }
 },bootstrapReady:()=>bootstrapReady,bootstrapAddress:()=>bootstrap&&bootstrap.address(),close(){if(timer)clearInterval(timer);try{udp.close();search.close();}catch{}if(bootstrap)bootstrap.close();server.close();},devices:()=>({...devices})};
}
module.exports={createReceiver};
if(require.main===module){
 const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});let receiver;
 const emit=o=>process.stdout.write(JSON.stringify(o)+'\n');
 rl.on('line',async line=>{try{
  let m=JSON.parse(line);
  if(!receiver){receiver=createReceiver(m,emit);let port=await receiver.listen(m.port||47832);emit({type:'ready',port,bootstrap:receiver.bootstrapReady(),devices:receiver.devices()});}
  else receiver.command(m);
 }catch(e){emit({type:'fatal',reason:e.message});process.exitCode=1;rl.close();}});
 rl.on('close',()=>{if(receiver)receiver.close();process.exit();});
}

