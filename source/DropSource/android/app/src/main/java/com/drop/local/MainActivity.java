package com.drop.local;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;
import android.hardware.*;
import android.os.VibrationEffect;
import android.os.Vibrator;

public class MainActivity extends Activity implements SensorEventListener {
 LinearLayout root; Store store; ArrayList<Uri> pending=new ArrayList<>(); boolean waitingPermission;
 List<Discovery.Pc> nearby=new ArrayList<>();boolean searching,initialSearch,resumed,armed;
 SensorManager sensors;long firstMotion,lastMotion;
 static final int INK=0xff161619,MUTED=0xff62626b,BG=0xfff5f5f7;
 int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 GradientDrawable shape(int color,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;}
 TextView label(String s,int size,int color,boolean bold){
  TextView v=new TextView(this);v.setText(s);v.setTextSize(size);v.setTextColor(color);if(bold)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);return v;
 }
 void add(View v,int top){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(top);root.addView(v,p);}
 void button(String s,boolean primary,Runnable action){
  Button b=new Button(this);b.setAllCaps(false);b.setText(s);b.setTextSize(16);b.setTextColor(primary?Color.WHITE:INK);b.setBackground(shape(primary?INK:0xffe5e5e9,32));b.setElevation(0);b.setStateListAnimator(null);
  LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(54));p.topMargin=dp(12);root.addView(b,p);b.setOnClickListener(v->action.run());
 }
 @Override public void onCreate(Bundle b){super.onCreate(b);store=new Store(this);readIntent(getIntent());if(handleLink(getIntent())){render();return;}if(autoShare())return;render();}
 @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);readIntent(i);if(handleLink(i)){render();return;}if(!autoShare())render();}
 boolean autoShare(){
  if((Intent.ACTION_SEND.equals(getIntent().getAction())||Intent.ACTION_SEND_MULTIPLE.equals(getIntent().getAction()))&&store.device()!=null&&!pending.isEmpty()){
   if(store.shake()){render();arm();return true;}
   startTransfer();finish();return true;
  }return false;
 }
 void readIntent(Intent i){
  String a=i.getAction();if(Intent.ACTION_SEND.equals(a)||Intent.ACTION_SEND_MULTIPLE.equals(a)||"com.drop.RETRY".equals(a)){
   pending.clear();
   if(i.getClipData()!=null){for(int n=0;n<i.getClipData().getItemCount();n++){Uri u=i.getClipData().getItemAt(n).getUri();if(u!=null)pending.add(u);}}
   if(pending.isEmpty()&&Intent.ACTION_SEND_MULTIPLE.equals(a)){ArrayList<Uri> list=i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);if(list!=null)pending.addAll(list);}
   if(pending.isEmpty()&&!Intent.ACTION_SEND_MULTIPLE.equals(a)){Uri u=i.getParcelableExtra(Intent.EXTRA_STREAM);if(u!=null)pending.add(u);}
  }
 }
 void render(){
  ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(0xfff3f3f8);root=new LinearLayout(this);root.setOrientation(1);root.setPadding(dp(24),dp(36),dp(24),dp(32));scroll.addView(root);setContentView(scroll);
  add(label("●  DROP",13,0xff635b91,true),0);
  add(label("Connect a PC",34,INK,true),12);add(label("Find your Windows PC on this network.",16,MUTED,false),5);
  JSONObject d=store.device();
  if(d!=null){
   TextView status=label("●  Connected to "+d.optString("name"),16,INK,true);status.setPadding(dp(20),dp(18),dp(20),dp(18));status.setBackground(shape(0xffe3def6,22));add(status,22);
  }
  if(!pending.isEmpty()){
   add(label(pending.size()+" file(s) ready",17,INK,true),20);
   if(d!=null)button(store.shake()?"Shake to send · or tap here":"Send to "+d.optString("name"),true,this::send);
  }
  add(label(searching?"Nearby PCs · searching…":"Nearby PCs",19,INK,true),26);
  if(nearby.isEmpty()){
   TextView empty=label(searching?"Looking on your local network…":"No PCs found yet. Check that Drop is running on your PC.",15,MUTED,false);
   empty.setPadding(dp(18),dp(16),dp(18),dp(16));empty.setBackground(shape(Color.WHITE,20));add(empty,12);
  }else for(Discovery.Pc pc:nearby){
   TextView card=label("▣   "+pc.name+"   ›",17,INK,true);card.setPadding(dp(20),dp(18),dp(20),dp(18));card.setBackground(shape(Color.WHITE,20));
   add(card,10);card.setOnClickListener(v->connectNearby(pc));
  }
  button(searching?"Searching…":"Refresh nearby PCs",false,()->{if(!searching)discover();});
  button("Scan QR code",false,()->{
   if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.CAMERA},10);
   else startActivityForResult(new Intent(this,ScanActivity.class),1);
  });
  if(store.devices().size()>1)button("Switch paired PC",false,()->{
   ArrayList<JSONObject> list=store.devices();String[] names=new String[list.size()];
   for(int i=0;i<names.length;i++)names[i]=list.get(i).optString("name")+" · "+list.get(i).optString("host");
   new AlertDialog.Builder(this).setTitle("Paired PCs").setItems(names,(a,n)->{
    try{store.select(list.get(n).getString("pin"));render();}catch(Exception e){message("Could not switch PC.");}
   }).setNegativeButton("Cancel",null).show();
  });
  button("Manual connection",false,()->manual("",Net.PORT));
  if(d!=null)button("Choose files to send",true,()->{
   Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
   startActivityForResult(i,2);
  });
  Switch shake=new Switch(this);shake.setText("Shake to send in Drop");shake.setTextColor(INK);shake.setTextSize(16);shake.setChecked(store.shake());
  shake.setOnCheckedChangeListener((v,on)->{store.shake(on);arm();});add(shake,20);
  add(label("Select files in Drop or share them to Drop first, then shake while this screen is open.",13,MUTED,false),4);
  if(d!=null)button("Forget paired PC",false,()->new AlertDialog.Builder(this).setMessage("Remove this pairing?").setNegativeButton("Cancel",null).setPositiveButton("Forget",(a,b)->{store.clear();render();}).show());
 }
 @Override public void onRequestPermissionsResult(int request,String[] p,int[] results){super.onRequestPermissionsResult(request,p,results);
  if(request==10&&results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)startActivityForResult(new Intent(this,ScanActivity.class),1);
  if(request==11&&waitingPermission){waitingPermission=false;startTransfer();}
 }
 @Override protected void onActivityResult(int r,int result,Intent data){super.onActivityResult(r,result,data);if(result!=RESULT_OK||data==null)return;
  if(r==1)handleQr(data.getStringExtra("qr"));
  if(r==2){pending.clear();if(data.getClipData()!=null){for(int i=0;i<data.getClipData().getItemCount();i++)pending.add(data.getClipData().getItemAt(i).getUri());}else if(data.getData()!=null)pending.add(data.getData());
   for(Uri u:pending)try{getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
   if(!pending.isEmpty()){if(store.shake()){render();arm();}else send();}}
 }
 boolean handleLink(Intent i){
  if(Intent.ACTION_VIEW.equals(i.getAction())&&i.getData()!=null&&"drop".equals(i.getData().getScheme())){
   Uri link=i.getData();List<String> p=link.getPathSegments();
   if(!"pair".equals(link.getHost())||p.size()!=4){message("This is not a Drop pairing code.");return true;}
   new AlertDialog.Builder(this).setTitle("Connect to this PC?")
    .setMessage("Address  "+p.get(0)+":"+p.get(1)+"\nOnly connect if this code is shown on your PC.")
    .setNegativeButton("Cancel",null).setPositiveButton("Connect",(a,b)->handleQr(link.toString())).show();
   return true;
  }return false;
 }
 void handleQr(String text){
  try{
   Uri u=Uri.parse(text);
   if("http".equals(u.getScheme())&&u.getPort()==47833&&u.getHost()!=null&&u.getHost().matches("[0-9.]{7,15}")){
    String[] parts=(u.getFragment()==null?"":u.getFragment()).split("\\.",-1);
    if(parts.length!=2||!parts[0].matches("[0-9a-f]{16}")||!parts[1].matches("[A-Za-z0-9_-]{43}"))throw new Exception();
    pair(u.getHost(),Net.PORT,parts[0],parts[1]);return;
   }
   if(!"drop".equals(u.getScheme())||!"pair".equals(u.getHost()))throw new Exception();
   List<String> p=u.getPathSegments();
   if(p.size()!=4||!p.get(2).matches("[0-9a-f]{16}")||!p.get(3).matches("[A-Za-z0-9_-]{43}"))throw new Exception();
   pair(p.get(0),Integer.parseInt(p.get(1)),p.get(2),p.get(3));
  }catch(Exception e){message("This is not a Drop pairing code.");}
 }
 void message(String s){runOnUiThread(()->new AlertDialog.Builder(this).setMessage(s).setPositiveButton("OK",null).show());}
 EditText field(LinearLayout box,String hint,String value){EditText t=new EditText(this);t.setSingleLine();t.setHint(hint);t.setText(value);box.addView(t);return t;}
 void manual(String host,int port){
  LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setPadding(dp(20),0,dp(20),0);
  EditText h=field(box,"PC IP address",host),p=field(box,"Port",""+port),c=field(box,"Pairing code from PC","");p.setInputType(2);
  new AlertDialog.Builder(this).setTitle("Manual connection").setView(box).setNegativeButton("Cancel",null)
   .setPositiveButton("Continue",(a,b)->{
    String host2=h.getText().toString().trim(),code=c.getText().toString().trim().replace("-","").toLowerCase(Locale.ROOT);int port2;
    try{port2=Integer.parseInt(p.getText().toString());}catch(Exception e){message("Invalid port.");return;}
    new Thread(()->{try{String pin=Net.probe(host2,port2);runOnUiThread(()->new AlertDialog.Builder(this)
     .setTitle("Verify PC fingerprint").setMessage("Open Drop → ? on your PC. Confirm this matches the fingerprint shown there:\n\n"+pin.substring(0,12))
     .setNegativeButton("Cancel",null).setPositiveButton("Matches",(d,e)->pair(host2,port2,code,pin)).show());
    }catch(Exception e){message("Cannot reach PC: "+e.getMessage());}}).start();
   }).show();
 }
 void pair(String host,int port,String code,String pin){
  new Thread(()->{try{
   JSONObject result=Net.pair(host,port,pin,code,Build.MANUFACTURER+" "+Build.MODEL);
   result.put("host",host);result.put("port",port);result.put("pin",pin);store.save(result);
   runOnUiThread(()->{render();if(!pending.isEmpty())send();
    else if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
     requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},12);
   });
  }catch(Exception e){message("Pairing failed: "+e.getMessage());}}).start();
 }
 void discover(){
  if(searching)return;searching=true;render();
  new Thread(()->{List<Discovery.Pc> result=Discovery.find();runOnUiThread(()->{nearby=result;searching=false;if(!isFinishing())render();});}).start();
 }
 void connectNearby(Discovery.Pc pc){
  ProgressDialog dlg=ProgressDialog.show(this,"Connect to "+pc.name,"Checking the PC…",true,true);
  new Thread(()->{try{
   String pin=Net.probe(pc.host,pc.port);
   runOnUiThread(()->{dlg.dismiss();if(isFinishing())return;
    new AlertDialog.Builder(this).setTitle("Connect to "+pc.name+"?")
     .setMessage("Compare this fingerprint with Drop Help on your PC: "+pin.substring(0,12)+"\n\nYour PC will ask for approval.")
     .setNegativeButton("Cancel",null).setPositiveButton("Request access",(a,b)->requestAccess(pc,pin)).show();
   });
  }catch(Exception e){runOnUiThread(()->{dlg.dismiss();message("Cannot reach this PC. Check its firewall.");});}}).start();
 }
 void requestAccess(Discovery.Pc pc,String pin){
  ProgressDialog dlg=ProgressDialog.show(this,"Waiting for PC","Approve this phone on your Windows PC.",true,true);
  java.util.concurrent.atomic.AtomicBoolean cancel=new java.util.concurrent.atomic.AtomicBoolean();
  dlg.setOnCancelListener(d->cancel.set(true));
  new Thread(()->{try{
   Map<String,String> h=new HashMap<>();h.put("X-Device",Net.b64(Build.MANUFACTURER+" "+Build.MODEL));
   h.put("X-Device-Key",store.deviceKey());h.put("Content-Length","0");
   Net.Response r=Net.request(pc.host,pc.port,pin,"POST","/access/request",h);
   if(r.status!=200)throw new Exception("PC could not accept the request.");
   JSONObject answer=new JSONObject(r.body);String id=answer.optString("request","");
   for(int n=0;!id.isEmpty()&&n<110&&!cancel.get();n++){
    Thread.sleep(1000);r=Net.request(pc.host,pc.port,pin,"GET","/access/status/"+id,Collections.emptyMap());
    if(r.status==200){answer=new JSONObject(r.body);break;}
    if(r.status!=202)throw new Exception("The PC declined or the request expired.");
   }
   if(cancel.get())return;
   if(!answer.has("token"))throw new Exception("Connection request timed out.");
   answer.put("host",pc.host);answer.put("port",pc.port);answer.put("pin",pin);store.save(answer);
   runOnUiThread(()->{dlg.dismiss();render();if(!pending.isEmpty())send();});
  }catch(Exception e){runOnUiThread(()->{dlg.dismiss();if(!cancel.get())message("Connection failed: "+e.getMessage());});}}).start();
 }
 @Override protected void onResume(){super.onResume();resumed=true;arm();
  if(!initialSearch){initialSearch=true;discover();}
 }
 @Override protected void onPause(){resumed=false;disarm();super.onPause();}
 void disarm(){if(sensors!=null)sensors.unregisterListener(this);armed=false;firstMotion=lastMotion=0;}
 void arm(){
  if(!resumed||!store.shake()||pending.isEmpty()||store.device()==null){disarm();return;}
  if(armed)return;
  sensors=(SensorManager)getSystemService(SENSOR_SERVICE);Sensor s=sensors.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION);
  if(s==null)s=sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
  if(s!=null)armed=sensors.registerListener(this,s,SensorManager.SENSOR_DELAY_GAME);
 }
 @Override public void onAccuracyChanged(Sensor s,int accuracy){}
 @Override public void onSensorChanged(SensorEvent e){
  if(!armed||e.values.length<3)return;
  float magnitude=(float)Math.sqrt(e.values[0]*e.values[0]+e.values[1]*e.values[1]+e.values[2]*e.values[2]);
  if(e.sensor.getType()==Sensor.TYPE_ACCELEROMETER)magnitude=Math.abs(magnitude-9.81f);
  long now=SystemClock.elapsedRealtime();
  if(magnitude<15||now-lastMotion<90)return;lastMotion=now;
  if(firstMotion==0||now-firstMotion>700){firstMotion=now;return;}
  disarm();
  try{Vibrator v=(Vibrator)getSystemService(VIBRATOR_SERVICE);v.vibrate(VibrationEffect.createOneShot(75,VibrationEffect.DEFAULT_AMPLITUDE));}catch(Exception ignored){}
  send();
 }
 void send(){
  if(store.device()==null){message("Pair with a PC first.");return;}
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
   waitingPermission=true;requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);
  }else startTransfer();
 }
 void startTransfer(){
  if(pending.isEmpty())return;
  Intent i=TransferService.intent(this,pending,null,null);startForegroundService(i);pending.clear();render();
 }
}


