using System;
using System.IO;
using System.Windows;
using System.Windows.Markup;
using System.Windows.Media.Imaging;
class CheckWindow {
 [STAThread] static void Main(string[] args){
  try{
   Window w;using(var f=File.OpenRead(args[0]))w=(Window)XamlReader.Load(f);
   foreach(string n in new[]{"TitleBar","Pair","Qr","Code","Ip","Failed","Rows","Settings","Help","Min","Close","RetryAll","Dismiss"})
    if(w.FindName(n)==null)throw new Exception("Missing control "+n);
   Console.WriteLine("PASS Windows XAML and named controls");
   var qr=Qr.Make("drop://pair/192.168.1.24/47832/0123456789abcdef/"+new string('A',43));
   var enc=new PngBitmapEncoder();enc.Frames.Add(BitmapFrame.Create(qr));
   using(var f=File.Create(args[1]))enc.Save(f);
   Console.WriteLine("PASS QR image generated");
  }catch(Exception e){Console.WriteLine(e);Environment.ExitCode=1;}
 }
}
