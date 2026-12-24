using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
class CheckSetup {
 [STAThread] static void Main(string[] args){
  try{
   var asm=Assembly.LoadFrom(args[0]);Window w;
   using(var f=asm.GetManifestResourceStream("setup.xaml"))w=(Window)XamlReader.Load(f);
   foreach(string n in new[]{"TitleBar","Heading","StatusTitle","StatusDetail","Progress","Action","Cancel","Close"})
    if(w.FindName(n)==null)throw new Exception("Missing setup control "+n);
   using(var f=asm.GetManifestResourceStream("payload.zip"))if(f==null)throw new Exception("Missing payload");
   ((TextBlock)w.FindName("Heading")).Text="Upgrade Drop";
   ((TextBlock)w.FindName("StatusTitle")).Text="Previous Drop installation found";
   ((TextBlock)w.FindName("StatusDetail")).Text="Setup will replace verified Drop app files automatically. Downloads and settings will stay.";
   ((Button)w.FindName("Action")).Content="Upgrade Drop";
   w.Loaded+=(s,e)=>w.Dispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle,new Action(()=>{
    w.UpdateLayout();var bmp=new RenderTargetBitmap(620,440,96,96,PixelFormats.Pbgra32);bmp.Render((Visual)w.Content);
    var enc=new PngBitmapEncoder();enc.Frames.Add(BitmapFrame.Create(bmp));
    using(var f=File.Create(args[1]))enc.Save(f);
    Console.WriteLine("PASS embedded setup interface and payload");w.Close();
   }));
   var app=new Application();app.DispatcherUnhandledException+=(s,e)=>{Console.WriteLine(e.Exception);e.Handled=true;app.Shutdown(1);Environment.ExitCode=1;};
   app.Run(w);
  }catch(Exception e){Console.WriteLine(e);Environment.ExitCode=1;}
 }
}
