using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using Microsoft.Win32;
[assembly:AssemblyTitle("Drop Setup")]
[assembly:AssemblyProduct("Drop")]
[assembly:AssemblyVersion("1.3.0.0")]
class SetupWizard {
 static string Programs=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs");
 static string Destination=Path.Combine(Programs,"Drop");
 static string UninstallKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Drop";
 static Window window;
 static bool busy, finished, removing;
 static List<string> found=new List<string>();
 static Mutex instance;
 static string Self {get{return Assembly.GetExecutingAssembly().Location;}}
 static T E<T>(string name) where T:class {return window.FindName(name) as T;}
 static string Full(string p){return Path.GetFullPath(p).TrimEnd(Path.DirectorySeparatorChar);}
 static bool Same(string a,string b){return String.Equals(Full(a),Full(b),StringComparison.OrdinalIgnoreCase);}
 static string Safe(string root,string relative){
  if(String.IsNullOrWhiteSpace(relative)||Path.IsPathRooted(relative))throw new IOException("Invalid package path");
  string r=Full(root), p=Path.GetFullPath(Path.Combine(r,relative.Replace('/',Path.DirectorySeparatorChar)));
  if(!p.StartsWith(r+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid package path");
  CheckLinks(p);return p;
 }
 static void CheckLinks(string p){
  string q=p;
  while(!String.IsNullOrEmpty(q)){
   if((File.Exists(q)||Directory.Exists(q))&&(File.GetAttributes(q)&FileAttributes.ReparsePoint)!=0)throw new IOException("A Drop folder contains a linked path. Setup stopped for safety.");
   string parent=Path.GetDirectoryName(q);if(parent==q)break;q=parent;
  }
 }
 static bool Verified(string dir){
  try{
   if(!Same(Path.GetDirectoryName(Full(dir)),Programs)||!Path.GetFileName(Full(dir)).StartsWith("Drop",StringComparison.OrdinalIgnoreCase))return false;
   CheckLinks(dir);
   string marker=Safe(dir,".drop-install"),exe=Safe(dir,"Drop.exe");
   return File.Exists(marker)&&File.ReadAllText(marker).StartsWith("Drop ",StringComparison.Ordinal)&&File.Exists(exe)&&
    String.Equals(FileVersionInfo.GetVersionInfo(exe).ProductName,"Drop",StringComparison.Ordinal);
  }catch{return false;}
 }
 static List<string> Discover(){
  var list=new List<string>();
  if(Directory.Exists(Programs))foreach(string d in Directory.GetDirectories(Programs,"Drop*"))
   if(Verified(d))list.Add(Full(d));
  return list;
 }
 static List<string> PayloadFiles(){
  using(var z=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"),ZipArchiveMode.Read))
   return z.Entries.Where(e=>!String.IsNullOrEmpty(e.Name)).Select(e=>e.FullName.Replace('/',Path.DirectorySeparatorChar)).ToList();
 }
 static void Extract(string folder){
  Directory.CreateDirectory(folder);
  using(var z=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"),ZipArchiveMode.Read)){
   foreach(var e in z.Entries){
    if(String.IsNullOrEmpty(e.Name))continue;
    string p=Safe(folder,e.FullName);Directory.CreateDirectory(Path.GetDirectoryName(p));e.ExtractToFile(p,true);
   }
  }
 }
 static List<string> Owned(string dir){
  // Only paths in the signed-off package list may be replaced or removed.
  var allowed=new HashSet<string>(PayloadFiles(),StringComparer.OrdinalIgnoreCase);
  allowed.Add("DropSetup.exe");allowed.Add(".drop-install");allowed.Add(".drop-files");
  string manifest=Safe(dir,".drop-files");
  if(!File.Exists(manifest))return allowed.ToList(); // 1.0 installations
  return File.ReadAllLines(manifest).Where(x=>allowed.Contains(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
 }
 static void StopOwned(string dir){
  foreach(string rel in new[]{"Drop.exe",Path.Combine("engine","DropEngine.exe")}){
   string expected=Safe(dir,rel);
   foreach(var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(rel))){
    using(p)try{
     if(!Same(p.MainModule.FileName,expected))continue;
     try{p.CloseMainWindow();}catch{}
     if(!p.WaitForExit(800)){p.Kill();p.WaitForExit(5000);}
    }catch(InvalidOperationException){}
   }
  }
 }
 static void RemoveOwned(string dir){
  if(!Verified(dir))throw new IOException("The previous Drop installation could not be verified.");
  StopOwned(dir);
  var paths=Owned(dir);
  foreach(string rel in paths.Where(x=>x!=".drop-install")){
   string p=Safe(dir,rel);if(File.Exists(p))File.Delete(p);
  }
  string marker=Safe(dir,".drop-install");if(File.Exists(marker))File.Delete(marker);
  PruneEmpty(dir);
 }
 static void PruneEmpty(string dir){
  if(!Directory.Exists(dir))return;
  foreach(string d in Directory.GetDirectories(dir)){
   if((File.GetAttributes(d)&FileAttributes.ReparsePoint)!=0)continue;
   PruneEmpty(d);
  }
  try{Directory.Delete(dir,false);}catch(IOException){}
 }
 static void Link(string file,string target,string icon,bool allowReplace){
  Type t=Type.GetTypeFromProgID("WScript.Shell");dynamic shell=Activator.CreateInstance(t);
  if(File.Exists(file)){
   dynamic old=shell.CreateShortcut(file);string prior=old.TargetPath;
   if(!allowReplace||String.IsNullOrEmpty(prior)||!found.Any(d=>Same(prior,Path.Combine(d,"Drop.exe"))||Same(prior,Path.Combine(d,"Drop-Android.apk"))))
    throw new IOException("An unrelated shortcut already uses the name "+Path.GetFileName(file));
  }
  dynamic link=shell.CreateShortcut(file);link.TargetPath=target;link.WorkingDirectory=Destination;link.IconLocation=icon;link.Save();
 }
 static void CheckShortcut(string file){
  if(!File.Exists(file))return;
  dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  dynamic old=shell.CreateShortcut(file);string prior=old.TargetPath;
  if(String.IsNullOrEmpty(prior)||!found.Any(d=>Same(prior,Path.Combine(d,"Drop.exe"))||Same(prior,Path.Combine(d,"Drop-Android.apk"))))
   throw new IOException("An unrelated shortcut already uses the name "+Path.GetFileName(file));
 }
 static void Install(){
  if(Directory.Exists(Destination)&&!Verified(Destination))throw new IOException("The Drop folder exists but is not a verified installation. Setup will not overwrite it.");
  CheckShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Drop.lnk"));
  CheckShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop.lnk"));
  CheckShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop for Android.lnk"));
  foreach(string d in found)StopOwned(d);
  Directory.CreateDirectory(Programs);CheckLinks(Destination);
  string temp=Path.Combine(Path.GetTempPath(),"DropSetup-"+Guid.NewGuid().ToString("N"));
  string stage=Path.Combine(temp,"stage"),backup=Path.Combine(temp,"backup");
  var written=new List<string>();
  var oldOwned=Directory.Exists(Destination)?new HashSet<string>(Owned(Destination),StringComparer.OrdinalIgnoreCase):new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  try{
   Extract(stage);var paths=PayloadFiles();
   File.Copy(Self,Path.Combine(stage,"DropSetup.exe"),true);paths.Add("DropSetup.exe");
   paths.Add(".drop-install");paths.Add(".drop-files");
   File.WriteAllText(Path.Combine(stage,".drop-install"),"Drop 1.3.0");
   File.WriteAllLines(Path.Combine(stage,".drop-files"),paths);
   Directory.CreateDirectory(Destination);
   int count=0;
   foreach(string rel in paths){
    string dest=Safe(Destination,rel),src=Safe(stage,rel),bak=Safe(backup,rel);
    if(Same(dest,Self))continue;
    if(File.Exists(dest)){
     if(!oldOwned.Contains(rel))throw new IOException("A file outside the previous Drop installation would be overwritten.");
     Directory.CreateDirectory(Path.GetDirectoryName(bak));File.Copy(dest,bak,true);
    }
    Directory.CreateDirectory(Path.GetDirectoryName(dest));written.Add(rel);File.Copy(src,dest,true);
    Report(15+70.0*++count/paths.Count,"Installing Drop",rel);
   }
  }catch{
   foreach(string rel in written.AsEnumerable().Reverse()){
    try{string d=Safe(Destination,rel),b=Safe(backup,rel);if(File.Exists(b))File.Copy(b,d,true);else if(File.Exists(d))File.Delete(d);}catch{}
   }
   throw;
  }finally{try{if(Directory.Exists(temp))Directory.Delete(temp,true);}catch{}}
  Report(88,"Finishing setup","Creating shortcuts and registration");
  foreach(string d in found.Where(d=>!Same(d,Destination)))RemoveOwned(d);
  string exe=Path.Combine(Destination,"Drop.exe"),icon=Path.Combine(Destination,"assets","drop.ico");
  string desktop=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Drop.lnk");
  string start=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop.lnk");
  string apk=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop for Android.lnk");
  Link(desktop,exe,icon,found.Count>0);Link(start,exe,icon,found.Count>0);Link(apk,Path.Combine(Destination,"Drop-Android.apk"),icon,found.Count>0);
  using(var k=Registry.CurrentUser.CreateSubKey(UninstallKey)){
   k.SetValue("DisplayName","Drop");k.SetValue("DisplayVersion","1.3.0");k.SetValue("Publisher","Drop");
   k.SetValue("InstallLocation",Destination);k.SetValue("DisplayIcon",icon);
   k.SetValue("UninstallString","\""+Path.Combine(Destination,"DropSetup.exe")+"\" --uninstall");
  }
 }
 static void Remove(){
  foreach(string d in found)RemoveOwned(d);
  foreach(string file in new[]{
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Drop.lnk"),
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop.lnk"),
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Drop for Android.lnk")}){
   if(!File.Exists(file))continue;
   try{
    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    dynamic link=shell.CreateShortcut(file);string target=link.TargetPath;
    if(!String.IsNullOrEmpty(target)&&found.Any(d=>Same(target,Path.Combine(d,"Drop.exe"))||Same(target,Path.Combine(d,"Drop-Android.apk"))))File.Delete(file);
   }catch{}
  }
  Registry.CurrentUser.DeleteSubKeyTree(UninstallKey,false);
 }
 static void Report(double value,string title,string detail){
  window.Dispatcher.BeginInvoke(new Action(()=>{
   E<ProgressBar>("Progress").Value=value;E<TextBlock>("StatusTitle").Text=title;E<TextBlock>("StatusDetail").Text=detail;
  }));
 }
 static void Work(){
  busy=true;E<Button>("Action").IsEnabled=false;E<Button>("Cancel").IsEnabled=false;E<Button>("Close").IsEnabled=false;
  E<ProgressBar>("Progress").Visibility=Visibility.Visible;
  var worker=new Thread(()=>{
   try{
    if(removing)Remove();else Install();
    window.Dispatcher.BeginInvoke(new Action(()=>{
     busy=false;finished=true;E<Button>("Close").IsEnabled=true;E<Button>("Cancel").IsEnabled=true;
     E<Button>("Cancel").Content="Close";E<Button>("Action").IsEnabled=true;
     E<Button>("Action").Content=removing?"Done":"Open Drop";
     E<TextBlock>("Heading").Text=removing?"Drop removed":"Drop is ready";
     E<TextBlock>("StatusTitle").Text=removing?"Removal complete":"Installation complete";
     E<TextBlock>("StatusDetail").Text=removing?"Your downloads and settings were kept.":"Drop is installed for your Windows account.";
     E<ProgressBar>("Progress").Value=100;
    }));
   }catch(Exception ex){
    string message=ex.Message;
    window.Dispatcher.BeginInvoke(new Action(()=>{
     busy=false;E<Button>("Close").IsEnabled=true;E<Button>("Cancel").IsEnabled=true;
     E<Button>("Action").IsEnabled=true;E<Button>("Action").Content="Try again";
     E<TextBlock>("StatusTitle").Text="Setup could not finish";E<TextBlock>("StatusDetail").Text=message;
     E<ProgressBar>("Progress").Visibility=Visibility.Collapsed;
    }));
   }
  }){IsBackground=true};
  worker.SetApartmentState(ApartmentState.STA);worker.Start();
 }
 [STAThread] static void Main(string[] args){
  if(args.Length==2&&args[0]=="--test-extract"){Extract(Path.GetFullPath(args[1]));return;}
  if(args.Length>0&&args[0]=="--uninstall"){
   string copy=Path.Combine(Path.GetTempPath(),"DropRemove-"+Guid.NewGuid().ToString("N")+".exe");
   File.Copy(Self,copy);Process.Start(copy,"--remove");return;
  }
  bool acquired;instance=new Mutex(true,@"Local\DropSetupInstaller",out acquired);if(!acquired)return;
  removing=args.Length>0&&args[0]=="--remove";found=Discover();
  using(var f=Assembly.GetExecutingAssembly().GetManifestResourceStream("setup.xaml"))window=(Window)XamlReader.Load(f);
  E<FrameworkElement>("TitleBar").MouseLeftButtonDown+=(s,e)=>{try{window.DragMove();}catch{}};
  E<Button>("Close").Click+=(s,e)=>{if(!busy)window.Close();};
  E<Button>("Cancel").Click+=(s,e)=>{if(!busy)window.Close();};
  if(removing){
   E<TextBlock>("Heading").Text="Remove Drop";E<TextBlock>("Subtitle").Text="Remove the verified Windows installation.";
   E<TextBlock>("StatusTitle").Text="Keep your files";E<TextBlock>("StatusDetail").Text="Downloads and settings will be preserved.";
   E<Button>("Action").Content="Remove Drop";
  }else if(found.Count>0){
   E<TextBlock>("Heading").Text="Upgrade Drop";E<TextBlock>("StatusTitle").Text="Previous Drop installation found";
   E<TextBlock>("StatusDetail").Text="Setup will replace verified Drop app files automatically. Downloads and settings will stay.";
   E<Button>("Action").Content="Upgrade Drop";
  }else{
   E<TextBlock>("StatusTitle").Text="Ready to install";
   E<TextBlock>("StatusDetail").Text="Installs for your Windows account and includes the Android APK.";
  }
  E<Button>("Action").Click+=(s,e)=>{
   if(finished){if(!removing)Process.Start(Path.Combine(Destination,"Drop.exe"));window.Close();return;}
   if(removing&&found.Count==0){window.Close();return;}
   Work();
  };
  window.Closing+=(s,e)=>{if(busy)e.Cancel=true;};
  new Application().Run(window);instance.ReleaseMutex();instance.Dispose();
 }
}
