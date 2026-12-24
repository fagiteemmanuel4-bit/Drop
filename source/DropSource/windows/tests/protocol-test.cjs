'use strict';
const {createReceiver}=require('../engine/server.cjs');
const fs=require('fs'),path=require('path'),https=require('https'),crypto=require('crypto'),assert=require('assert');
const root=fs.mkdtempSync(path.join(process.argv[2],'protocol-'));
const pfx=fs.readFileSync(process.argv[3]).toString('base64'),events=[];
const receiver=createReceiver({pfx,code:'0123456789abcdef',vaultKey:crypto.randomBytes(32).toString('base64'),
 state:path.join(root,'state'),folder:path.join(root,'downloads'),name:'Test PC',advertise:false},e=>events.push(e));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await pause(50);}throw Error('Timed out');}
function request(port,method,url,headers={},body){
 return new Promise((resolve,reject)=>{
  const q=https.request({host:'127.0.0.1',port,method,path:url,headers,agent:false,rejectUnauthorized:false},r=>{
   let chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body:Buffer.concat(chunks).toString()}));
  });q.on('error',reject);q.setTimeout(10000,()=>q.destroy(Error('timeout')));q.end(body);
 });
}
function pass(m){console.log('PASS',m);}
(async()=>{
 const port=await receiver.listen(0);
 try{
  let r=await request(port,'POST','/pair',{'X-Code':'bad','X-Device':Buffer.from('Phone').toString('base64'),'Content-Length':0});
  assert.equal(r.status,403);pass('reject incorrect pairing code');
  r=await request(port,'POST','/pair',{'X-Code':'0123456789abcdef','X-Device':Buffer.from('Phone').toString('base64'),'Content-Length':0});
  assert.equal(r.status,200);let token=JSON.parse(r.body).token;pass('authenticated pairing');
  const auth={Authorization:'Bearer '+token};
  let id=crypto.randomBytes(16).toString('hex'),batch=crypto.randomBytes(16).toString('hex');
  r=await request(port,'HEAD','/file/'+id);assert.equal(r.status,403);pass('reject unauthenticated access');
  const data=crypto.randomBytes(8192);
  const h={...auth,'X-Name':Buffer.from('sample.bin').toString('base64'),'X-Size':8192,'X-Offset':0,'X-Batch':batch,'X-Total':2,'Content-Length':8192};
  const cut=https.request({host:'127.0.0.1',port,method:'POST',path:'/file/'+id,headers:h,agent:false,rejectUnauthorized:false});
  cut.on('error',()=>{});cut.write(data.subarray(0,1024));
  await until(()=>events.some(e=>e.Status==='start'));await pause(150);cut.destroy();
  await until(()=>events.some(e=>e.Status==='failed'));pass('interruption reported');
  r=await request(port,'HEAD','/file/'+id,auth);assert.equal(Number(r.headers['x-offset']),1024);pass('resume offset retained');
  r=await request(port,'POST','/file/'+id,{...h,'X-Offset':1024,'Content-Length':7168},data.subarray(1024));
  if(r.status!==200)console.error('Resume events',events);
  assert.equal(r.status,200);assert.deepEqual(fs.readFileSync(path.join(root,'downloads','sample.bin')),data);pass('resume and content integrity');
  r=await request(port,'POST','/file/'+crypto.randomBytes(16).toString('hex'),h,data);
  assert.equal(r.status,200);assert(fs.existsSync(path.join(root,'downloads','sample (1).bin')));pass('multiple files and duplicate names');
  receiver.command({op:'retry',token,id});r=await request(port,'GET','/retry/'+id,auth);assert(JSON.parse(r.body).retry);pass('retry request');
  r=await request(port,'HEAD','/file/'+id,auth);assert.equal(r.headers['x-complete'],'1');pass('idempotent completed upload');
  receiver.command({op:'revoke',token});r=await request(port,'HEAD','/file/'+id,auth);assert.equal(r.status,403);pass('revoked pairing');
 }finally{receiver.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
