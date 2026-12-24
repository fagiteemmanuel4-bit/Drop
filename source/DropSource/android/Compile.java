import javax.tools.*;
import java.io.*;
import java.net.URI;
import java.util.*;
import java.util.zip.*;
public class Compile {
 static class Entry extends SimpleJavaFileObject {
  final ZipFile zip; final ZipEntry entry; final String binary;
  Entry(ZipFile z,ZipEntry e){super(URI.create("zipclass:///"+e.getName()),Kind.CLASS);zip=z;entry=e;binary=e.getName().substring(0,e.getName().length()-6).replace('/','.');}
  public InputStream openInputStream() throws IOException{return zip.getInputStream(entry);}
 }
 public static void main(String[] args)throws Exception{
  JavaCompiler compiler=ToolProvider.getSystemJavaCompiler();
  StandardJavaFileManager base=compiler.getStandardFileManager(null,null,null);
  Map<String,List<Entry>> packages=new HashMap<>();Map<String,Entry> names=new HashMap<>();
  List<ZipFile> zips=new ArrayList<>();
  for(int i=0;i<2;i++){ZipFile z=new ZipFile(args[i]);zips.add(z);Enumeration<? extends ZipEntry> it=z.entries();
   while(it.hasMoreElements()){ZipEntry e=it.nextElement();if(!e.getName().endsWith(".class")||e.getName().startsWith("META-INF/"))continue;
    Entry f=new Entry(z,e);names.put(f.binary,f);int k=f.binary.lastIndexOf('.');String pkg=k<0?"":f.binary.substring(0,k);
    packages.computeIfAbsent(pkg,x->new ArrayList<>()).add(f);
   }
  }
  JavaFileManager fm=new ForwardingJavaFileManager<StandardJavaFileManager>(base){
   public Iterable<JavaFileObject> list(Location l,String p,Set<JavaFileObject.Kind> kinds,boolean recurse)throws IOException{
    if(l==StandardLocation.CLASS_PATH&&kinds.contains(JavaFileObject.Kind.CLASS)){
     List<JavaFileObject> out=new ArrayList<>();List<Entry> entries=packages.get(p);if(entries!=null)out.addAll(entries);
     if(recurse)for(Map.Entry<String,List<Entry>> e:packages.entrySet())if(e.getKey().startsWith(p+"."))out.addAll(e.getValue());
     return out;
    }return super.list(l,p,kinds,recurse);
   }
   public String inferBinaryName(Location l,JavaFileObject f){return f instanceof Entry?((Entry)f).binary:super.inferBinaryName(l,f);}
   public JavaFileObject getJavaFileForInput(Location l,String n,JavaFileObject.Kind k)throws IOException{
    if(l==StandardLocation.CLASS_PATH&&k==JavaFileObject.Kind.CLASS&&names.containsKey(n))return names.get(n);
    return super.getJavaFileForInput(l,n,k);
   }
  };
  List<String> sources=Arrays.asList(args).subList(3,args.length);
  boolean ok=compiler.getTask(null,fm,null,Arrays.asList("-source","8","-target","8","-encoding","UTF-8","-d",args[2]),null,base.getJavaFileObjectsFromStrings(sources)).call();
  fm.close();for(ZipFile z:zips)z.close();if(!ok)System.exit(1);
 }
}
