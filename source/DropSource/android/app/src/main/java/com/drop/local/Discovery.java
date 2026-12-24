package com.drop.local;

import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Local discovery. Replies are hints only. Pairing always uses TLS and PC approval. */
final class Discovery {
 static final class Pc {
  final String name,host;final int port;
  Pc(String name,String host,int port){this.name=name;this.host=host;this.port=port;}
 }
 static List<Pc> find() {
  LinkedHashMap<String,Pc> found=new LinkedHashMap<>();
  try(DatagramSocket s=new DatagramSocket()){
   s.setBroadcast(true);s.setSoTimeout(180);
   ArrayList<InetAddress> targets=new ArrayList<>();
   targets.add(InetAddress.getByName("255.255.255.255"));
   targets.add(InetAddress.getByName("239.255.77.77"));
   Enumeration<NetworkInterface> nets=NetworkInterface.getNetworkInterfaces();
   while(nets!=null&&nets.hasMoreElements()){
    NetworkInterface n=nets.nextElement();if(!n.isUp()||n.isLoopback())continue;
    for(InterfaceAddress a:n.getInterfaceAddresses())if(a.getAddress() instanceof Inet4Address){
     if(a.getBroadcast()!=null)targets.add(a.getBroadcast());
     // Unicast discovery helps when a router blocks broadcast or multicast.
     byte[] ip=a.getAddress().getAddress();
     if(a.getNetworkPrefixLength()>=24&&targets.size()<12){
      for(int i=1;i<255;i++){byte[] b=ip.clone();b[3]=(byte)i;targets.add(InetAddress.getByAddress(b));}
     }
    }
   }
   byte[] query="DROP-SEARCH-1".getBytes(StandardCharsets.UTF_8);
   for(InetAddress target:targets)try{s.send(new DatagramPacket(query,query.length,target,47834));}catch(Exception ignored){}
   long until=System.currentTimeMillis()+1500;
   while(System.currentTimeMillis()<until)try{
    byte[] b=new byte[512];DatagramPacket p=new DatagramPacket(b,b.length);s.receive(p);
    String[] parts=new String(b,0,p.getLength(),StandardCharsets.UTF_8).split(" ",3);
    if(parts.length!=3||!parts[0].equals("DROP-FOUND-1"))continue;
    int port=Integer.parseInt(parts[1]);if(port!=Net.PORT)continue;
    String host=p.getAddress().getHostAddress();found.put(host,new Pc(parts[2].substring(0,Math.min(120,parts[2].length())),host,port));
   }catch(SocketTimeoutException ignored){}catch(Exception ignored){}
  }catch(Exception ignored){}
  return new ArrayList<>(found.values());
 }
}
