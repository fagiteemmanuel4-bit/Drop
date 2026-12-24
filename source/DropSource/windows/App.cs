using System;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Linq;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Media.Animation;
using System.Windows.Threading;
using FolderBrowserDialog=System.Windows.Forms.FolderBrowserDialog;
using DialogResult=System.Windows.Forms.DialogResult;
using System.Web.Script.Serialization;
using System.Media;
using Drop;
using Button=System.Windows.Controls.Button;
using Image=System.Windows.Controls.Image;
using MessageBox=System.Windows.MessageBox;
using Orientation=System.Windows.Controls.Orientation;

class App {
 static Window w,overlay;
 static Receiver receiver;
 static string root,settingsPath,ip;
 static Settings settings;
 static SoundPlayer transferSound,errorSound;
 static TextBlock overlayText;
 static ProgressBar progress;
 static DispatcherTimer hide;
 static int overlayGeneration;
 static MediaElement video; static bool videoActive,videoReady,videoFailed,pendingSound;
 static ScaleTransform orbScale; static int orbStep=-1;
 static System.Windows.Forms.NotifyIcon tray; static bool exiting,tipShown;
 static Dictionary<string,TransferEvent> files=new Dictionary<string,TransferEvent>();
 static Dictionary<string,int> successes=new Dictionary<string,int>();
 static HashSet<string> sounded=new HashSet<string>();
 static HashSet<string> errors=new HashSet<string>();
 static JavaScriptSerializer json=new JavaScriptSerializer();
 public class Settings {public string Folder{get;set;} public bool Sound{get;set;} public double X{get;set;} public double Y{get;set;}}
 static T E<T>(string name) where T:class {return w.FindName(name) as T;}
 static void Save(){File.WriteAllText(settingsPath,json.Serialize(settings));}
 static string ChooseFolder(string initial){
  using(var d=new FolderBrowserDialog{Description="Choose where Drop saves received files",SelectedPath=initial,ShowNewFolderButton=true}){
   return d.ShowDialog()==DialogResult.OK?d.SelectedPath:null;
  }
 }
 [STAThread] static void Main(){try{Run();}catch(Exception e){MessageBox.Show("Drop could not start.\\n"+e.Message,"Drop",MessageBoxButton.OK,MessageBoxImage.Error);}}
 static void Run(){
  root=AppDomain.CurrentDomain.BaseDirectory;
  string state=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Drop");
  Directory.CreateDirectory(state);settingsPath=Path.Combine(state,"settings.json");
  settings=File.Exists(settingsPath)?json.Deserialize<Settings>(File.ReadAllText(settingsPath)):new Settings{Sound=true,X=-1,Y=-1};
  if(String.IsNullOrEmpty(settings.Folder)||!Directory.Exists(settings.Folder)){
   settings.Folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Downloads","Drop");
   Directory.CreateDirectory(settings.Folder);Save();
  }
  using(var f=File.OpenRead(Path.Combine(root,"Window.xaml")))w=(Window)XamlReader.Load(f);
  w.FontFamily=new FontFamily(new Uri(root),"./assets/fonts/#Outfit");
  w.Icon=BitmapFrame.Create(new Uri(Path.Combine(root,"assets","drop.ico")));
  try{transferSound=new SoundPlayer(Path.Combine(root,"assets","transfer.wav"));transferSound.LoadAsync();errorSound=new SoundPlayer(Path.Combine(root,"assets","error.wav"));errorSound.LoadAsync();}catch{}
  receiver=new Receiver(settings.Folder);ip=LocalIP();
  DesktopExperience.PrepareFolder(settings.Folder,Path.Combine(root,"assets","drop.ico"));
  receiver.Approval+=(id,name)=>w.Dispatcher.BeginInvoke(new Action(()=>{
   string choice=DesktopExperience.Approval(w,name);receiver.Decide(id,choice);
  }));
  receiver.Changed+=ev=>w.Dispatcher.BeginInvoke(new Action(()=>Update(ev)));
  E<System.Windows.Controls.TextBlock>("Ip").Text=ip+":"+receiver.Port;
  E<System.Windows.Controls.TextBlock>("Code").Text=String.Join("-",Enumerable.Range(0,4).Select(i=>receiver.Code.Substring(i*4,4)).ToArray());
  E<Image>("Qr").Source=Qr.Make(receiver.Bootstrap
   ?"http://"+ip+":47833/#"+receiver.Code+"."+receiver.Pin
   :"drop://pair/"+ip+"/"+receiver.Port+"/"+receiver.Code+"/"+receiver.Pin);
  var steps=E<StackPanel>("Steps");
  string[] labels={"Scan with your phone camera","Install or open Drop to pair","Select files and share to Drop"};
  for(int i=0;i<3;i++){
   var row=new StackPanel{Orientation=Orientation.Horizontal,Margin=new Thickness(0,0,0,i==2?0:20)};
   var number=Text((i+1).ToString(),14,"#A1A1AA");number.HorizontalAlignment=System.Windows.HorizontalAlignment.Center;
   row.Children.Add(new Border{Width=34,Height=34,CornerRadius=new CornerRadius(17),BorderThickness=new Thickness(1),BorderBrush=Brush("#3F3F46"),Child=number});
   var label=Text(labels[i],18,"#F4F4F5");label.Margin=new Thickness(16,0,0,0);row.Children.Add(label);steps.Children.Add(row);
  }
  E<Grid>("TitleBar").MouseLeftButtonDown+=(s,e)=>{try{w.DragMove();}catch{}};
  E<Button>("Min").Click+=(s,e)=>w.WindowState=WindowState.Minimized;
  E<Button>("Close").Click+=(s,e)=>w.Close();
  E<Button>("Settings").Click+=(s,e)=>SettingsMenu(E<Button>("Settings"));
  E<Button>("Help").Click+=(s,e)=>{
   string hash="Unavailable";try{using(var sha=System.Security.Cryptography.SHA256.Create())
    hash=BitConverter.ToString(sha.ComputeHash(File.ReadAllBytes(Path.Combine(root,"Drop-Android.apk")))).Replace("-","").ToLowerInvariant();}catch{}
   MessageBox.Show((receiver.Bootstrap?"Scan with your phone camera to open local setup. Allow TCP 47833 on your private network.":"Local setup is unavailable. Open Drop on Android and scan this code.")+
    "\nBoth devices must be on a reachable local network.\n\nManual pairing fingerprint: "+receiver.Pin.Substring(0,12)+
    "\nPort: "+receiver.Port+"\n\nAndroid APK SHA-256:\n"+hash+"\n\nFiles are saved to "+settings.Folder,"Drop help");
  };
  E<Button>("Dismiss").Click+=(s,e)=>{E<Grid>("Failed").Visibility=Visibility.Collapsed;E<Grid>("Pair").Visibility=Visibility.Visible;E<Grid>("Footer").Visibility=Visibility.Visible;};
  E<Button>("RetryAll").Click+=(s,e)=>{foreach(var ev in files.Values.Where(x=>x.Status=="failed").ToArray())Request(ev);};
  tray=new System.Windows.Forms.NotifyIcon{Icon=new System.Drawing.Icon(Path.Combine(root,"assets","drop.ico")),Text="Drop is ready",Visible=true};
  var trayMenu=new System.Windows.Forms.ContextMenuStrip();
  trayMenu.Items.Add("Open Drop",null,(s,e)=>OpenWindow());
  trayMenu.Items.Add("Quit Drop",null,(s,e)=>Quit());
  tray.ContextMenuStrip=trayMenu;tray.DoubleClick+=(s,e)=>OpenWindow();
  w.Closing+=(s,e)=>{if(!exiting){e.Cancel=true;w.Hide();if(!tipShown){tipShown=true;tray.ShowBalloonTip(2000,"Drop","Drop is still ready in the system tray.",System.Windows.Forms.ToolTipIcon.Info);}}};
  w.Closed+=(s,e)=>{receiver.Dispose();if(overlay!=null)overlay.Close();if(tray!=null)tray.Dispose();};
  var timer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(2)};
  string welcome=Path.Combine(state,"welcomed-1.3");
  w.ContentRendered+=(s,e)=>{
   if(!File.Exists(welcome)){
    File.WriteAllText(welcome,"1");
    DesktopExperience.Welcome(w,()=>System.Diagnostics.Process.Start("explorer.exe","\""+settings.Folder+"\""));
   }
  };
  // The pairing window is ready immediately.
  new System.Windows.Application().Run(w);
 }
 static void OpenWindow(){w.Show();w.WindowState=WindowState.Normal;w.Activate();}
 static void Quit(){exiting=true;w.Close();System.Windows.Application.Current.Shutdown();}
 static Brush Brush(string c){return (Brush)new BrushConverter().ConvertFromString(c);}
 static TextBlock Text(string s,double size,string color){return new TextBlock{Text=s,FontSize=size,Foreground=Brush(color),VerticalAlignment=VerticalAlignment.Center};}
 static string LocalIP(){
  var candidates=NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up&&n.NetworkInterfaceType!=NetworkInterfaceType.Loopback)
   .SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(a=>a.Address).Where(a=>a.AddressFamily==AddressFamily.InterNetwork&&!IPAddress.IsLoopback(a)&&!a.ToString().StartsWith("169.254")).ToList();
  return candidates.Count>0?candidates[0].ToString():"127.0.0.1";
 }
 static void SettingsMenu(Button b){
  var menu=new ContextMenu();
  var folder=new MenuItem{Header="Change download folder…"};folder.Click+=(s,e)=>{var path=ChooseFolder(settings.Folder);if(path!=null){settings.Folder=path;receiver.Folder=path;Save();DesktopExperience.PrepareFolder(path,Path.Combine(root,"assets","drop.ico"));}};menu.Items.Add(folder);
  var sound=new MenuItem{Header="Play transfer sounds",IsCheckable=true,IsChecked=settings.Sound};sound.Click+=(s,e)=>{settings.Sound=sound.IsChecked;Save();};menu.Items.Add(sound);
  var devices=new MenuItem{Header="Paired devices"};
  foreach(var d in receiver.Devices()){string token=d.Key;var item=new MenuItem{Header="Remove "+d.Value};item.Click+=(s,e)=>{receiver.Revoke(token);};devices.Items.Add(item);}
  if(devices.Items.Count==0)devices.Items.Add(new MenuItem{Header="No paired devices",IsEnabled=false});
  menu.Items.Add(devices);var pathItem=new MenuItem{Header="Open download folder"};pathItem.Click+=(s,e)=>System.Diagnostics.Process.Start("explorer.exe",settings.Folder);menu.Items.Add(pathItem);
  menu.PlacementTarget=b;menu.IsOpen=true;
 }
 static void OverlayVideo(bool playSound){
  pendingSound|=playSound;
  if(overlay==null){
   overlay=new Window{Width=224,Height=264,WindowStyle=WindowStyle.None,AllowsTransparency=true,Background=Brush("#00000000"),ShowInTaskbar=false,Topmost=true,ResizeMode=ResizeMode.NoResize,WindowStartupLocation=WindowStartupLocation.Manual};
   var layout=new StackPanel();
   var orbHost=new Grid{Width=216,Height=216};
   var orb=new Grid{Width=200,Height=200,RenderTransformOrigin=new Point(.5,.5)};
   orbScale=new ScaleTransform(1,1);orb.RenderTransform=orbScale;
   video=new MediaElement{Height=200,Width=200,Clip=new EllipseGeometry(new Point(100,100),100,100),LoadedBehavior=MediaState.Manual,UnloadedBehavior=MediaState.Stop,IsMuted=true,Volume=0,Stretch=Stretch.Uniform,Source=new Uri(Path.Combine(root,"assets","transfer.mp4"))};
   Action playPending=()=>{if(!pendingSound)return;pendingSound=false;if(settings.Sound&&transferSound!=null)try{transferSound.Play();}catch{}};
   var placeholder=new System.Windows.Shapes.Ellipse{Width=190,Height=190,Fill=new RadialGradientBrush(System.Windows.Media.Colors.White,System.Windows.Media.Color.FromRgb(38,38,48))};
   orb.Children.Add(placeholder);
   video.Visibility=Visibility.Hidden;
   video.MediaOpened+=(s,e)=>{
    videoReady=true;
    video.Visibility=Visibility.Visible;placeholder.Visibility=Visibility.Collapsed;
    if(videoActive)playPending();
   };
   video.MediaEnded+=(s,e)=>{if(videoActive){video.Position=TimeSpan.Zero;video.Play();}};
   video.MediaFailed+=(s,e)=>{videoFailed=true;video.Visibility=Visibility.Hidden;placeholder.Visibility=Visibility.Visible;playPending();};
   orb.Children.Add(video);orbHost.Children.Add(orb);layout.Children.Add(orbHost);
   var footer=new DockPanel{Height=40,Margin=new Thickness(10,0,10,0)};
   var mark=new Viewbox{Width=13,Height=16,Margin=new Thickness(0,0,8,0)};
   var canvas=new Canvas{Width=96,Height=112};
   canvas.Children.Add(new System.Windows.Shapes.Path{Data=Geometry.Parse("M48 6 C60 26 76 42 76 60 A28 28 0 0 1 20 60 C20 42 36 26 48 6Z"),Fill=Brush("#F4F4F5")});
   canvas.Children.Add(new System.Windows.Shapes.Path{Data=Geometry.Parse("M10 90 C22 108 74 108 86 90"),Stroke=Brush("#F4F4F5"),StrokeThickness=7,StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round});
   mark.Child=canvas;DockPanel.SetDock(mark,Dock.Left);footer.Children.Add(mark);
   var panel=new StackPanel{VerticalAlignment=VerticalAlignment.Center};
   overlayText=Text("Receiving files",11,"#F4F4F5");panel.Children.Add(overlayText);
   progress=new ProgressBar{Height=3,Minimum=0,Maximum=100,Margin=new Thickness(0,4,0,0),Foreground=Brush("#F4F4F5"),Background=Brush("#27272A")};panel.Children.Add(progress);
   footer.Children.Add(panel);
   layout.Children.Add(new Border{Width=208,Height=42,Background=Brush("#E6141417"),BorderBrush=Brush("#3F3F46"),BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(21),Child=footer});
   var surface=new Grid{Background=Brush("#00000000")};surface.Children.Add(layout);overlay.Content=surface;
   ((FrameworkElement)overlay.Content).RenderTransform=new TranslateTransform();
   overlay.MouseLeftButtonDown+=(s,e)=>{try{overlay.DragMove();settings.X=overlay.Left;settings.Y=overlay.Top;Save();}catch{}};
   hide=new DispatcherTimer{Interval=TimeSpan.FromSeconds(1)};
   hide.Tick+=(s,e)=>{
    hide.Stop();int generation=++overlayGeneration;
    var fade=new DoubleAnimation(0,TimeSpan.FromMilliseconds(180));
    fade.Completed+=(a,b)=>{if(generation==overlayGeneration){videoActive=false;video.Stop();overlay.Hide();}};
    overlay.BeginAnimation(Window.OpacityProperty,fade);
   };
  }
  var area=SystemParameters.WorkArea;
  overlay.Left=settings.X>=area.Left&&settings.X+overlay.Width<=area.Right?settings.X:area.Right-overlay.Width-16;
  overlay.Top=settings.Y>=area.Top&&settings.Y+overlay.Height<=area.Bottom?settings.Y:area.Top+16;
  hide.Stop();++overlayGeneration;bool wasActive=videoActive;videoActive=true;
  if(!wasActive){
   orbStep=-1;orbScale.BeginAnimation(ScaleTransform.ScaleXProperty,null);orbScale.BeginAnimation(ScaleTransform.ScaleYProperty,null);
   orbScale.ScaleX=1;orbScale.ScaleY=1;
  }
  if(!overlay.IsVisible){
   overlay.BeginAnimation(Window.OpacityProperty,null);overlay.Opacity=0;overlay.Show();
   overlay.BeginAnimation(Window.OpacityProperty,new DoubleAnimation(0,1,TimeSpan.FromMilliseconds(220)));
   ((TranslateTransform)((FrameworkElement)overlay.Content).RenderTransform).BeginAnimation(TranslateTransform.YProperty,new DoubleAnimation(-10,0,TimeSpan.FromMilliseconds(220)));
  }else{overlay.BeginAnimation(Window.OpacityProperty,null);overlay.Opacity=1;}
  if(!videoFailed&&!wasActive)video.Play();
  if(pendingSound&&settings.Sound&&transferSound!=null)try{transferSound.Play();}catch{}pendingSound=false;
 }
 static void Update(TransferEvent ev){
  files[ev.Token+ev.id]=ev;
  if(ev.Status=="start"){
   OverlayVideo(sounded.Add(ev.Batch)&&settings.Sound);
  }
  if(ev.Status=="failed"){
   if(errors.Add(ev.Batch)&&settings.Sound&&errorSound!=null)try{errorSound.Play();}catch{}
   E<Grid>("Pair").Visibility=Visibility.Collapsed;E<Grid>("Footer").Visibility=Visibility.Collapsed;E<Grid>("Failed").Visibility=Visibility.Visible;RenderFailures();OpenWindow();
  }
  if(ev.Status=="success"){successes[ev.Batch]=successes.ContainsKey(ev.Batch)?successes[ev.Batch]+1:1;files.Remove(ev.Token+ev.id);}
  var batch=files.Values.Where(x=>x.Batch==ev.Batch).ToArray();
  long total=batch.Sum(x=>x.Size),done=batch.Sum(x=>x.Done);
  int complete=successes.ContainsKey(ev.Batch)?successes[ev.Batch]:0;
  if(overlay!=null){
   overlayText.Text="Drop  ·  "+complete+" of "+ev.Total+" files received";
   double fractions=batch.Where(x=>x.Status!="failed"&&x.Size>0).Sum(x=>(double)x.Done/x.Size);
   double value=ev.Total>0?Math.Min(100,100.0*(complete+fractions)/ev.Total):0;
   progress.BeginAnimation(System.Windows.Controls.Primitives.RangeBase.ValueProperty,new DoubleAnimation(value,TimeSpan.FromMilliseconds(180)));
   int step=(int)(value/5);
   if(step!=orbStep){
    orbStep=step;double scale=1.0-0.26*step/20.0;
    var shrink=new DoubleAnimation(scale,TimeSpan.FromMilliseconds(320)){EasingFunction=new QuadraticEase{EasingMode=EasingMode.EaseOut}};
    orbScale.BeginAnimation(ScaleTransform.ScaleXProperty,shrink);
    orbScale.BeginAnimation(ScaleTransform.ScaleYProperty,shrink);
   }
   if(complete>=ev.Total||batch.All(x=>x.Status=="failed"))hide.Start();
  }
  if(E<Grid>("Failed").Visibility==Visibility.Visible)RenderFailures();
 }
 static void RenderFailures(){
  var rows=E<StackPanel>("Rows");rows.Children.Clear();
  var failed=files.Values.Where(x=>x.Status=="failed").ToArray();
  E<TextBlock>("FailTitle").Text=failed.Length+" files failed";
  int received=failed.Select(x=>x.Batch).Distinct().Sum(b=>b!=null&&successes.ContainsKey(b)?successes[b]:0);
  E<TextBlock>("FailSummary").Text="Received "+received+" files. Retry on your phone if it is no longer connected.";
  foreach(var ev in failed){
   var g=new Grid();var st=new StackPanel{VerticalAlignment=VerticalAlignment.Center};
   st.Children.Add(Text(ev.Name,15,"#F4F4F5"));st.Children.Add(Text(ev.Reason,13,"#FCA5A5"));g.Children.Add(st);
   var b=new Button{Content="Retry",HorizontalAlignment=System.Windows.HorizontalAlignment.Right,VerticalAlignment=VerticalAlignment.Center};
   b.Click+=(s,e)=>Request(ev);g.Children.Add(b);
   rows.Children.Add(new Border{Height=72,Padding=new Thickness(20,0,14,0),CornerRadius=new CornerRadius(12),Background=Brush("#141417"),BorderBrush=Brush("#27272A"),BorderThickness=new Thickness(1),Margin=new Thickness(0,0,0,10),Child=g});
  }
  if(failed.Length==0){E<Grid>("Failed").Visibility=Visibility.Collapsed;E<Grid>("Pair").Visibility=Visibility.Visible;E<Grid>("Footer").Visibility=Visibility.Visible;}
 }
 static void Request(TransferEvent ev){receiver.RequestRetry(ev.Token,ev.id);ev.Reason="Retry requested. Keep Drop open on your phone.";RenderFailures();}
}







