package com.drop.local;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;
import java.util.*;

final class Store {
 static final String ALIAS="drop-pairings";
 static final Object LOCK=new Object();
 final SharedPreferences prefs;
 Store(Context c){prefs=c.getSharedPreferences("drop",Context.MODE_PRIVATE);}
 String deviceKey(){
  synchronized(LOCK){String value=prefs.getString("device-key",null);if(value!=null)return value;
   byte[] bytes=new byte[32];new java.security.SecureRandom().nextBytes(bytes);
   value=Base64.encodeToString(bytes,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
   prefs.edit().putString("device-key",value).commit();return value;
  }
 }
 boolean shake(){return prefs.getBoolean("shake",false);}
 void shake(boolean enabled){prefs.edit().putBoolean("shake",enabled).apply();}
 static SecretKey key()throws Exception {
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(!ks.containsAlias(ALIAS)){
   KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
   g.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());g.generateKey();
  }
  return (SecretKey)ks.getKey(ALIAS,null);
 }
 JSONObject read(){
  try{
   byte[] all=Base64.decode(prefs.getString("device",""),Base64.NO_WRAP);
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,all,0,12));
   JSONObject o=new JSONObject(new String(c.doFinal(all,12,all.length-12),java.nio.charset.StandardCharsets.UTF_8));
   if(o.has("token")){JSONObject list=new JSONObject();list.put("list",new JSONArray().put(o));list.put("selected",o.getString("pin"));return list;}
   return o;
  }catch(Exception e){return new JSONObject();}
 }
 ArrayList<JSONObject> devices(){
  synchronized(LOCK){ArrayList<JSONObject> out=new ArrayList<>();JSONArray a=read().optJSONArray("list");
   if(a!=null)for(int i=0;i<a.length();i++)if(a.optJSONObject(i)!=null)out.add(a.optJSONObject(i));return out;}
 }
 JSONObject device(){
  synchronized(LOCK){JSONObject o=read();String selected=o.optString("selected");JSONArray a=o.optJSONArray("list");
   if(a!=null)for(int i=0;i<a.length();i++){JSONObject d=a.optJSONObject(i);if(d!=null&&selected.equals(d.optString("pin")))return d;}return null;}
 }
 void write(JSONObject obj)throws Exception {
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
  byte[] iv=c.getIV(),data=c.doFinal(obj.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
  byte[] all=new byte[iv.length+data.length];System.arraycopy(iv,0,all,0,iv.length);System.arraycopy(data,0,all,iv.length,data.length);
  prefs.edit().putString("device",Base64.encodeToString(all,Base64.NO_WRAP)).apply();
 }
 void save(JSONObject obj)throws Exception {
  synchronized(LOCK){ArrayList<JSONObject> list=devices();String pin=obj.getString("pin");
   list.removeIf(d->pin.equals(d.optString("pin")));list.add(obj);
   JSONObject all=new JSONObject();all.put("list",new JSONArray(list));all.put("selected",pin);write(all);}
 }
 void select(String pin)throws Exception {
  synchronized(LOCK){JSONObject o=read();o.put("selected",pin);write(o);}
 }
 void clear(){
  synchronized(LOCK){try{String pin=read().optString("selected");ArrayList<JSONObject> list=devices();
   list.removeIf(d->pin.equals(d.optString("pin")));
   if(list.isEmpty()){prefs.edit().remove("device").apply();return;}
   JSONObject o=new JSONObject();o.put("list",new JSONArray(list));o.put("selected",list.get(0).getString("pin"));write(o);
  }catch(Exception ignored){}}
 }
}
