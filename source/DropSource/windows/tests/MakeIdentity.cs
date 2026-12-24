using System;
using System.IO;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
class MakeIdentity {
 static void Main(string[] args){
  using(var rsa=new RSACng(2048)){
   var req=new CertificateRequest("CN=Drop test",rsa,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
   using(var c=req.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1),DateTimeOffset.UtcNow.AddDays(2))){
    File.WriteAllBytes(args[0],c.Export(X509ContentType.Pfx,"drop"));
   }
  }
 }
}
