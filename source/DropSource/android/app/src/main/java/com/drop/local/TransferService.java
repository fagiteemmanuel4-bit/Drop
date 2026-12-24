package com.drop.local;
import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import javax.net.ssl.SSLSocket;
import org.json.JSONObject;

public class TransferService extends Service {
 static final String CHANNEL="transfers",RESULT="results";
 final ExecutorService coordinator=Executors.newSingleThreadExecutor();
 final ExecutorService workers=Executors.newFixedThreadPool(4);
 final ConcurrentHashMap<String,AtomicLong> progress=new ConcurrentHashMap<>();
 final ConcurrentHashMap<String,Long> sizes=new ConcurrentHashMap<>();
 final AtomicInteger success=new AtomicInteger(),failed=new AtomicInteger();
 volatile int count;volatile long lastUpdate;
 public static Intent intent(Context c,ArrayList<Uri> uris,String[] ids,String batch){
  if(ids==null){ids=new String[uris.size()];for(int n=0;n<ids.length;n++)ids[n]=UUID.randomUUID().toString().replace("-","");}
  if(batch==null)batch=UUID.randomUUID().toString().replace("-","");
  Intent i=new Intent(c,TransferService.class);i.putParcelableArrayListExtra("uris",uris);i.putExtra("ids",ids);i.putExtra("batch",batch);
  if(!uris.isEmpty()){ClipData clip=ClipData.newRawUri("Drop files",uris.get(0));for(int n=1;n<uris.size();n++)clip.addItem(new ClipData.Item(uris.get(n)));i.setClipData(clip);i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);}
  return i;
 }
 @Override public void onCreate(){super.onCreate();NotificationManager nm=getSystemService(NotificationManager.class);
  nm.createNotificationChannel(new NotificationChannel(CHANNEL,"File transfers",NotificationManager.IMPORTANCE_LOW));
  nm.createNotificationChannel(new NotificationChannel(RESULT,"Transfer results",NotificationManager.IMPORTANCE_DEFAULT));
 }
 @Override public int onStartCommand(Intent i,int flags,int startId){
  startForeground(41,notification("Preparing transfer",0,true,null));
  if(i==null){stopSelf(startId);return START_NOT_STICKY;}
  coordinator.execute(()->{try{runBatch(i);}catch(Exception e){finish("Transfer failed",e.getMessage(),i,true);}finally{stopForeground(STOP_FOREGROUND_REMOVE);stopSelf(startId);}});
  return START_NOT_STICKY;
 }
 @Override public IBinder onBind(Intent i){return null;}
 Notification notification(String text,int percent,boolean ongoing,PendingIntent retry){
  Notification.Builder b=new Notification.Builder(this,ongoing?CHANNEL:RESULT)
   .setSmallIcon(android.R.drawable.stat_sys_upload).setContentTitle("Drop").setContentText(text)
   .setOnlyAlertOnce(ongoing).setOngoing(ongoing);
  if(ongoing)b.setProgress(100,percent,false);
  if(retry!=null)b.addAction(new Notification.Action.Builder(null,"Retry",retry).build());
  return b.build();
 }
 void update(){
  long now=System.currentTimeMillis();if(now-lastUpdate<250)return;lastUpdate=now;
  long total=0,done=0;for(long s:sizes.values())total+=s;for(AtomicLong v:progress.values())done+=v.get();
  int pc=total==0?0:(int)Math.min(100,100.0*done/total);
  int ok=success.get(),bad=failed.get();
  String text=ok+" sent · "+Math.max(0,count-ok-bad)+" remaining · "+bad+" failed · "+pc+"%";
  getSystemService(NotificationManager.class).notify(41,notification(text,pc,true,null));
 }
 void finish(String title,String detail,Intent source,boolean canRetry){
  PendingIntent retry=null;
  if(canRetry){
   Intent i=new Intent(source);i.setClass(this,TransferService.class);
   retry=PendingIntent.getForegroundService(this,42,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  }
  getSystemService(NotificationManager.class).notify(42,notification(title+" · "+detail,100,false,retry));
 }
 void runBatch(Intent i)throws Exception {
  ArrayList<Uri> uris=i.getParcelableArrayListExtra("uris");String[] ids=i.getStringArrayExtra("ids");String batch=i.getStringExtra("batch");
  JSONObject d=new Store(this).device();if(d==null||uris==null||ids==null||ids.length!=uris.size())throw new IOException("Pair a PC first");
  String oldHost=d.optString("host");int oldPort=d.optInt("port");
  Net.resolve(d);if(!oldHost.equals(d.optString("host"))||oldPort!=d.optInt("port"))new Store(this).save(d);
  count=uris.size();success.set(0);failed.set(0);progress.clear();sizes.clear();
  ConcurrentHashMap<Integer,String> problems=new ConcurrentHashMap<>();
  List<Future<?>> tasks=new ArrayList<>();
  for(int n=0;n<count;n++){final int k=n;tasks.add(workers.submit(()->{
   Exception error=null;
   for(int attempt=0;attempt<2;attempt++){
    try{send(uris.get(k),ids[k],batch,d);success.incrementAndGet();update();return;}
    catch(Exception e){error=e;if(attempt==0)try{Thread.sleep(700);}catch(InterruptedException ignored){}}
   }
   problems.put(k,error==null?"Connection failed":String.valueOf(error.getMessage()));failed.incrementAndGet();update();
  }));}
  for(Future<?> t:tasks)t.get();
  // Allow a retry requested from the Windows error panel while this phone is connected.
  if(!problems.isEmpty()){
   long end=System.currentTimeMillis()+12000;
   while(!problems.isEmpty()&&System.currentTimeMillis()<end){
    for(Integer k:new ArrayList<>(problems.keySet())){
     try{
      Map<String,String> h=Net.auth(d.getString("token"));
      Net.Response r=Net.request(d.getString("host"),d.getInt("port"),d.getString("pin"),"GET","/retry/"+ids[k],h);
      if(r.status==200&&new JSONObject(r.body).optBoolean("retry")){
       try{send(uris.get(k),ids[k],batch,d);problems.remove(k);failed.decrementAndGet();success.incrementAndGet();update();}catch(Exception ignored){}
      }
     }catch(Exception ignored){}
    }
    if(!problems.isEmpty())Thread.sleep(1000);
   }
  }
  if(problems.isEmpty())finish("Transfer complete",success.get()+" of "+count+" files sent",i,false);
  else finish("Partial transfer",success.get()+" sent, "+failed.get()+" failed",i,true);
 }
 static String safeName(String s){
  if(s==null||s.isEmpty())s="File";
  s=s.replaceAll("[<>:\"/\\\\|?*\\x00-\\x1F]","_").replaceAll("[. ]+$","");
  if(s.isEmpty())s="File";
  if(s.matches("(?i)^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\\..*)?$"))s="_"+s;
  return s.length()>240?s.substring(0,240):s;
 }
 void send(Uri uri,String id,String batch,JSONObject d)throws Exception {
  String name="File";long size=-1;
  try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
   if(c!=null&&c.moveToFirst()){if(!c.isNull(0))name=c.getString(0);if(!c.isNull(1))size=c.getLong(1);}
  }catch(Exception ignored){}
  name=safeName(name);
  File temp=null;
  try{
   if(size<0){
    temp=File.createTempFile("drop-",".cache",getCacheDir());
    try(InputStream in=getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(temp)){
     if(in==null)throw new IOException("Cannot open file");byte[] b=new byte[131072];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
    }
    size=temp.length();
   }
   sizes.put(id,size);AtomicLong p=progress.computeIfAbsent(id,k->new AtomicLong());update();
   String host=d.getString("host"),pin=d.getString("pin"),token=d.getString("token");int port=d.getInt("port");
   Net.Response head=Net.request(host,port,pin,"HEAD","/file/"+id,Net.auth(token));
   if(head.status!=200)throw new IOException("PC rejected the connection. Pair again if needed.");
   if("1".equals(head.h.get("X-Complete"))){p.set(size);return;}
   long offset=Long.parseLong(head.h.getOrDefault("X-Offset","0"));if(offset<0||offset>size)throw new IOException("Invalid resume offset");
   p.set(offset);
   try(SSLSocket s=Net.connect(host,port,pin,false);
       InputStream in=temp==null?getContentResolver().openInputStream(uri):new FileInputStream(temp)){
    if(in==null)throw new IOException("Cannot open file");
    long skip=offset;while(skip>0){long n=in.skip(skip);if(n<=0){if(in.read()<0)throw new EOFException();n=1;}skip-=n;}
    Map<String,String> h=Net.auth(token);h.put("X-Name",Net.b64(name));h.put("X-Size",""+size);h.put("X-Offset",""+offset);
    h.put("X-Batch",batch);h.put("X-Total",""+count);h.put("Content-Length",""+(size-offset));
    OutputStream out=s.getOutputStream();Net.headers(out,"POST","/file/"+id,h);
    byte[] b=new byte[524288];long remaining=size-offset;
    while(remaining>0){int n=in.read(b,0,(int)Math.min(b.length,remaining));if(n<0)throw new EOFException("File changed during transfer");out.write(b,0,n);remaining-=n;p.addAndGet(n);update();}
    out.flush();Net.Response response=Net.response(new BufferedInputStream(s.getInputStream(),8192));
    if(response.status!=200)throw new IOException("PC could not save this file");
   }
  }finally{if(temp!=null)temp.delete();}
 }
 @Override public void onDestroy(){coordinator.shutdownNow();workers.shutdownNow();super.onDestroy();}
}
