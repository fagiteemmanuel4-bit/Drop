'use strict';
const {createReceiver}=require('../engine/server.cjs');
const fs=require('fs'),path=require('path'),https=require('https'),crypto=require('crypto'),assert=require('assert');
const [root,pfx]=process.argv.slice(2);
const state=fs.mkdtempSync(path.join(root,'approval-')),vaultKey=crypto.randomBytes(32).toString('base64');
const config={pfx:fs.readFileSync(pfx).toString('base64'),vaultKey,code:'0123456789abcdef',
 state,folder:path.join(state,'downloads'),name:'Test PC',advertise:false};
let events=[],receiver=createReceiver(config,e=>events.push(e));
function call(port,method,url,headers={}){
 return new Promise((resolve,reject)=>{
  const req=https.request({host:'127.0.0.1',port,method,path:url,headers,rejectUnauthorized:false,agent:false},res=>{
   let body='';res.on('data',b=>body+=b);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(body||'{}')}));
  });req.on('error',reject);req.end();
 });
}
(async()=>{
 let port=await receiver.listen(0);
 try{
  const headers={'X-Device':Buffer.from('Test phone').toString('base64'),'X-Device-Key':'A'.repeat(43),'Content-Length':0};
  let r=await call(port,'POST','/access/request',headers),id=r.body.request;
  assert(id&&events.some(e=>e.type==='approval'&&e.id===id));
  assert.equal((await call(port,'GET','/access/status/'+id)).status,202);
  receiver.command({op:'approval',id,choice:'deny'});
  assert.equal((await call(port,'GET','/access/status/'+id)).status,403);
  r=await call(port,'POST','/access/request',headers);id=r.body.request;
  receiver.command({op:'approval',id,choice:'once'});
  r=await call(port,'GET','/access/status/'+id);assert(r.body.token);
  assert.equal((await call(port,'GET','/retry/x',{Authorization:'Bearer '+r.body.token})).status,200);
  r=await call(port,'POST','/access/request',headers);id=r.body.request;
  receiver.command({op:'approval',id,choice:'always'});
  r=await call(port,'GET','/access/status/'+id);const token=r.body.token;
  assert(token);receiver.close();
  receiver=createReceiver(config,e=>events.push(e));port=await receiver.listen(0);
  r=await call(port,'POST','/access/request',headers);assert.equal(r.body.token,token);
  receiver.command({op:'revoke',token});
  r=await call(port,'POST','/access/request',headers);assert(r.body.request);
  console.log('PASS deny, allow once, persistent trust and revocation');
 }finally{receiver.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
