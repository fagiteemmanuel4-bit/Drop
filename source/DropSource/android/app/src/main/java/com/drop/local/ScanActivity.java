package com.drop.local;
import android.app.Activity;
import android.content.Intent;
import android.hardware.Camera;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import java.util.concurrent.*;

@SuppressWarnings("deprecation")
public class ScanActivity extends Activity implements SurfaceHolder.Callback,Camera.PreviewCallback {
 Camera camera;SurfaceView surface;volatile boolean busy,finished;
 ExecutorService worker=Executors.newSingleThreadExecutor();
 @Override public void onCreate(Bundle b){super.onCreate(b);
  FrameLayout frame=new FrameLayout(this);surface=new SurfaceView(this);frame.addView(surface);surface.getHolder().addCallback(this);
  TextView hint=new TextView(this);hint.setText("Scan the QR code on your PC");hint.setTextColor(-1);hint.setBackgroundColor(0x99000000);hint.setGravity(17);hint.setPadding(20,24,20,24);
  FrameLayout.LayoutParams p=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM);frame.addView(hint,p);setContentView(frame);
 }
 public void surfaceCreated(SurfaceHolder h){try{camera=Camera.open();camera.setDisplayOrientation(90);camera.setPreviewDisplay(h);camera.setPreviewCallback(this);camera.startPreview();}
  catch(Exception e){Toast.makeText(this,"Camera unavailable",Toast.LENGTH_LONG).show();finish();}}
 public void surfaceChanged(SurfaceHolder h,int f,int w,int height){}
 public void surfaceDestroyed(SurfaceHolder h){if(camera!=null){try{camera.setPreviewCallback(null);camera.stopPreview();camera.release();}catch(Exception ignored){}camera=null;}}
 public void onPreviewFrame(byte[] data,Camera c){
  if(busy||finished||camera==null)return;busy=true;
  Camera.Size size=c.getParameters().getPreviewSize();byte[] copy=data.clone();int w=size.width,h=size.height;
  worker.execute(()->{try{
   PlanarYUVLuminanceSource src=new PlanarYUVLuminanceSource(copy,w,h,0,0,w,h,false);
   Result r=new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(src)));
   if(r.getText().startsWith("drop:")||r.getText().startsWith("http://")){finished=true;runOnUiThread(()->{setResult(RESULT_OK,new Intent().putExtra("qr",r.getText()));finish();});}
  }catch(Exception ignored){}finally{busy=false;}});
 }
 @Override protected void onDestroy(){finished=true;worker.shutdownNow();super.onDestroy();}
}
