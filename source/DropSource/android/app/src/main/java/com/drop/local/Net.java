package com.drop.local;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.net.ssl.*;
import org.json.JSONObject;

final class Net {
 static final int PORT=47832;
 static String pin(byte[] cert)throws Exception {
  return Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(cert),Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
 }
 static String b64(String s){return Base64.encodeToString(s.getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP);}
 static SSLSocket connect(String host,int port,String expected,boolean probe)throws Exception {
  if(host==null||!host.matches("[a-zA-Z0-9.\\-]{1,253}")||port<1||port>65535)throw new IOException("Invalid address");
  X509TrustManager tm=new X509TrustManager(){
   public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
   public void checkClientTrusted(X509Certificate[] c,String a)throws java.security.cert.CertificateException{throw new java.security.cert.CertificateException();}
   public void checkServerTrusted(X509Certificate[] c,String a)throws java.security.cert.CertificateException{
    try{if(c.length==0||(!probe&&(expected==null||!MessageDigest.isEqual(pin(c[0].getEncoded()).getBytes(StandardCharsets.US_ASCII),expected.getBytes(StandardCharsets.US_ASCII)))))throw new Exception();}
    catch(Exception e){throw new java.security.cert.CertificateException("PC fingerprint does not match");}
   }
  };
  SSLContext ctx=SSLContext.getInstance("TLS");ctx.init(null,new TrustManager[]{tm},new SecureRandom());
  Socket raw=new Socket();raw.setTcpNoDelay(true);raw.setSendBufferSize(1048576);raw.setReceiveBufferSize(1048576);
  raw.connect(new InetSocketAddress(host,port),8000);raw.setSoTimeout(30000);
  SSLSocket s=(SSLSocket)ctx.getSocketFactory().createSocket(raw,host,port,true);
  try{s.startHandshake();return s;}catch(Exception e){try{s.close();}catch(Exception ignored){}throw e;}
 }
 static String probe(String host,int port)throws Exception {
  try(SSLSocket s=connect(host,port,null,true)){return pin(s.getSession().getPeerCertificates()[0].getEncoded());}
 }
 static void resolve(JSONObject d)throws Exception {
  String pin=d.getString("pin");int port=d.getInt("port");
  try(SSLSocket s=connect(d.getString("host"),port,pin,false)){return;}catch(Exception ignored){}
  try(DatagramSocket udp=new DatagramSocket(null)){
   udp.setReuseAddress(true);udp.bind(new InetSocketAddress(47831));udp.setSoTimeout(500);
   long until=System.currentTimeMillis()+4500;
   while(System.currentTimeMillis()<until){try{
    byte[] buf=new byte[512];DatagramPacket packet=new DatagramPacket(buf,buf.length);udp.receive(packet);
    String[] a=new String(buf,0,packet.getLength(),StandardCharsets.UTF_8).split(" ",3);
    if(a.length!=3||!a[0].equals("DROP1"))continue;
    String host=packet.getAddress().getHostAddress();int p=Integer.parseInt(a[1]);
    try(SSLSocket s=connect(host,p,pin,false)){d.put("host",host);d.put("port",p);return;}catch(Exception ignored){}
   }catch(SocketTimeoutException ignored){}}
  }
  throw new IOException("Paired PC is unavailable. Check the local network.");
 }
 static void headers(OutputStream out,String method,String path,Map<String,String> h)throws IOException {
  StringBuilder b=new StringBuilder(method+" "+path+" HTTP/1.1\r\nHost: Drop\r\nConnection: close\r\n");
  for(Map.Entry<String,String> e:h.entrySet()){
   if(e.getValue().contains("\r")||e.getValue().contains("\n"))throw new IOException("Invalid header");
   b.append(e.getKey()).append(": ").append(e.getValue()).append("\r\n");
  }
  out.write(b.append("\r\n").toString().getBytes(StandardCharsets.US_ASCII));out.flush();
 }
 static String line(InputStream in)throws IOException {
  ByteArrayOutputStream b=new ByteArrayOutputStream();int c;
  while((c=in.read())!=-1){if(c==10)break;if(c!=13)b.write(c);if(b.size()>8192)throw new IOException("Header too long");}
  if(c==-1&&b.size()==0)throw new EOFException();
  return b.toString("US-ASCII");
 }
 static class Response {int status;Map<String,String> h=new TreeMap<>(String.CASE_INSENSITIVE_ORDER);String body;}
 static Response response(InputStream in)throws IOException {
  Response r=new Response();String[] first=line(in).split(" ");r.status=Integer.parseInt(first[1]);
  for(int i=0;i<80;i++){String l=line(in);if(l.isEmpty())break;int k=l.indexOf(':');if(k>0)r.h.put(l.substring(0,k),l.substring(k+1).trim());}
  int n=Integer.parseInt(r.h.getOrDefault("Content-Length","0"));if(n<0||n>65536)throw new IOException("Invalid response");
  byte[] b=new byte[n];int off=0;while(off<n){int x=in.read(b,off,n-off);if(x<0)throw new EOFException();off+=x;}r.body=new String(b,StandardCharsets.UTF_8);return r;
 }
 static Map<String,String> auth(String token){Map<String,String> h=new HashMap<>();h.put("Authorization","Bearer "+token);return h;}
 static Response request(String host,int port,String pin,String method,String path,Map<String,String> h)throws Exception {
  try(SSLSocket s=connect(host,port,pin,false)){
   headers(s.getOutputStream(),method,path,h);return response(new BufferedInputStream(s.getInputStream(),8192));
  }
 }
 static JSONObject pair(String host,int port,String pin,String code,String device)throws Exception {
  Map<String,String> h=new HashMap<>();h.put("X-Code",code);h.put("X-Device",b64(device));h.put("Content-Length","0");
  Response r=request(host,port,pin,"POST","/pair",h);
  if(r.status!=200)throw new IOException("Pairing rejected. Check the code on your PC.");
  return new JSONObject(r.body);
 }
}
