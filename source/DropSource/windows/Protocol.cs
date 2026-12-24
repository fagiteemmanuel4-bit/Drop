using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Text;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Collections.Generic;
using System.Web.Script.Serialization;
namespace Drop {
public sealed class Receiver : IDisposable {
 public event Action<TransferEvent> Changed;
 public event Action<string,string> Approval;
 public readonly string State,Pin,Code;
 public int Port {get{return 47832;}}
 public bool Bootstrap {get;private set;}
 readonly Process process;
 readonly StreamWriter input;
 readonly object gate=new object();
 readonly ManualResetEvent ready=new ManualResetEvent(false);
 Dictionary<string,string> devices=new Dictionary<string,string>();
 string error;
 string folder;
 public string Folder {get{return folder;}set{folder=value;Send(new {op="folder",folder=value});}}
 static JavaScriptSerializer Json(){return new JavaScriptSerializer();}
 static byte[] Secret(string path,Func<byte[]> create){
  if(File.Exists(path))return ProtectedData.Unprotect(File.ReadAllBytes(path),null,DataProtectionScope.CurrentUser);
  byte[] b=create();File.WriteAllBytes(path,ProtectedData.Protect(b,null,DataProtectionScope.CurrentUser));return b;
 }
 static byte[] RandomBytes(int n){byte[] b=new byte[n];using(var r=RandomNumberGenerator.Create())r.GetBytes(b);return b;}
 public Receiver(string folder){
  this.folder=folder;
  State=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Drop");
  Directory.CreateDirectory(State);
  byte[] pfx=Secret(Path.Combine(State,"identity.dpapi"),()=>{
   using(var rsa=new RSACng(2048)){
    var req=new CertificateRequest("CN=Drop",rsa,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
    using(var c=req.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1),DateTimeOffset.UtcNow.AddYears(20)))return c.Export(X509ContentType.Pfx,"drop");
   }
  });
  byte[] key=Secret(Path.Combine(State,"vault.dpapi"),()=>RandomBytes(32));
  using(var cert=new X509Certificate2(pfx,"drop",X509KeyStorageFlags.EphemeralKeySet))
  using(var sha=SHA256.Create())Pin=Convert.ToBase64String(sha.ComputeHash(cert.RawData)).TrimEnd('=').Replace('+','-').Replace('/','_');
  Code=BitConverter.ToString(RandomBytes(8)).Replace("-","").ToLowerInvariant();
  string engine=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"engine");
  var start=new ProcessStartInfo{FileName=Path.Combine(engine,"DropEngine.exe"),Arguments="\""+Path.Combine(engine,"server.cjs")+"\"",UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true};
  start.EnvironmentVariables.Remove("NODE_OPTIONS");
  process=Process.Start(start);
  input=new StreamWriter(process.StandardInput.BaseStream,new UTF8Encoding(false)){AutoFlush=true};
  var output=new Thread(ReadOutput){IsBackground=true};output.Start();
  var err=new Thread(()=>{string t=process.StandardError.ReadToEnd();if(t.Length>0)error=t;}){IsBackground=true};err.Start();
  Send(new {pfx=Convert.ToBase64String(pfx),vaultKey=Convert.ToBase64String(key),code=Code,state=State,folder,name=Environment.MachineName,
   apkPath=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Drop-Android.apk"),
   bootstrapFile=Path.Combine(engine,"bootstrap.html")});
  Array.Clear(key,0,key.Length);Array.Clear(pfx,0,pfx.Length);
  if(!ready.WaitOne(20000)||error!=null){Dispose();throw new IOException("Drop receiver could not start. "+(error??"Check whether port 47832 is in use."));}
 }
 void ReadOutput(){
  try{
   using(var r=new StreamReader(process.StandardOutput.BaseStream,Encoding.UTF8)){
    string line;while((line=r.ReadLine())!=null){
     var j=Json().Deserialize<Dictionary<string,object>>(line);string type=(string)j["type"];
     if(type=="ready"||type=="devices"){
      var d=Json().Deserialize<Dictionary<string,string>>(Json().Serialize(j["devices"]));lock(gate)devices=d;
      if(type=="ready"){Bootstrap=j.ContainsKey("bootstrap")&&Convert.ToBoolean(j["bootstrap"]);ready.Set();}
     }else if(type=="transfer"){
      var e=Json().Deserialize<TransferEvent>(line);var cb=Changed;if(cb!=null)cb(e);
     }else if(type=="approval"){
      var cb=Approval;if(cb!=null)cb(Convert.ToString(j["id"]),Convert.ToString(j["name"]));
     }else if(type=="fatal"){error=Convert.ToString(j["reason"]);ready.Set();}
    }
   }
  }catch(Exception ex){error=ex.Message;}finally{if(!ready.WaitOne(0)){if(error==null)error="Receiver exited.";ready.Set();}}
 }
 void Send(object m){lock(gate){if(input!=null)input.WriteLine(Json().Serialize(m));}}
 public void RequestRetry(string token,string id){Send(new {op="retry",token,id});}
 public void Decide(string id,string choice){Send(new {op="approval",id,choice});}
 public Dictionary<string,string> Devices(){lock(gate)return new Dictionary<string,string>(devices);}
 public void Revoke(string token){Send(new {op="revoke",token});}
 public void Dispose(){try{input.Close();if(!process.WaitForExit(2000))process.Kill();}catch{}}
}
public class TransferEvent {
 public string Token,id,Name,Batch,Status,Reason;
 public long Done,Size;
 public int Total;
}
}

