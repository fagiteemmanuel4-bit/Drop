using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using Path=System.IO.Path;

namespace Drop {
 public static class DesktopExperience {
  public static void PrepareFolder(string folder,string icon) {
   try {
    Directory.CreateDirectory(folder);
    string incoming=Path.Combine(folder,".drop-incoming");
    Directory.CreateDirectory(incoming);
    File.SetAttributes(incoming,File.GetAttributes(incoming)|FileAttributes.Hidden);
    string ini=Path.Combine(folder,"desktop.ini");
    if(!File.Exists(ini)) {
     File.WriteAllText(ini,"[.ShellClassInfo]\r\nIconResource="+icon+",0\r\n",System.Text.Encoding.Unicode);
     File.SetAttributes(ini,FileAttributes.Hidden|FileAttributes.System);
     File.SetAttributes(folder,File.GetAttributes(folder)|FileAttributes.ReadOnly);
    }
   } catch {}
   try {
    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
    dynamic parent=shell.NameSpace(Path.GetDirectoryName(folder));
    dynamic item=parent.ParseName(Path.GetFileName(folder));
    if(item!=null)item.InvokeVerb("pintohome");
   } catch {}
  }
  static Brush ColorBrush(string s){return (Brush)new BrushConverter().ConvertFromString(s);}
  public static void Welcome(Window owner,Action openFolder) {
   var win=new Window{Owner=owner,Title="Welcome to Drop",Width=480,Height=470,WindowStartupLocation=WindowStartupLocation.CenterOwner,
    ResizeMode=ResizeMode.NoResize,Background=ColorBrush("#101014")};
   var box=new StackPanel{Margin=new Thickness(32)};
   var art=new Grid{Height=135,ClipToBounds=true};
   var orb=new Ellipse{Width=84,Height=84,Fill=new RadialGradientBrush(Colors.White,Color.FromRgb(55,55,67))};
   var scale=new ScaleTransform(1,1);orb.RenderTransformOrigin=new Point(.5,.5);orb.RenderTransform=scale;art.Children.Add(orb);
   var pulse=new DoubleAnimation(0.88,1.08,TimeSpan.FromSeconds(1.4)){AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever,
    EasingFunction=new SineEase{EasingMode=EasingMode.EaseInOut}};
   scale.BeginAnimation(ScaleTransform.ScaleXProperty,pulse);scale.BeginAnimation(ScaleTransform.ScaleYProperty,pulse);
   box.Children.Add(art);
   box.Children.Add(new TextBlock{Text="Welcome to Drop",FontSize=28,FontWeight=FontWeights.Bold,Foreground=Brushes.White,Margin=new Thickness(0,12,0,8)});
   box.Children.Add(new TextBlock{Text="Open Drop on your phone to find this PC. Approve the connection here, then share files from any app.",
    FontSize=16,TextWrapping=TextWrapping.Wrap,Foreground=ColorBrush("#B8B8C2"),LineHeight=24});
   var folder=new Button{Content="Open received files",Height=40,Margin=new Thickness(0,16,0,0)};
   folder.Click+=(s,e)=>{try{openFolder();}catch{}};box.Children.Add(folder);
   var done=new Button{Content="Get started",Height=42,Margin=new Thickness(0,8,0,0),Background=Brushes.White,Foreground=Brushes.Black};
   done.Click+=(s,e)=>win.Close();box.Children.Add(done);win.Content=box;
   win.Closed+=(s,e)=>{scale.BeginAnimation(ScaleTransform.ScaleXProperty,null);scale.BeginAnimation(ScaleTransform.ScaleYProperty,null);};
   win.ShowDialog();
  }
  public static string Approval(Window owner,string name) {
   string choice="deny";
   var win=new Window{Title="Drop connection request",Width=420,Height=255,WindowStartupLocation=WindowStartupLocation.CenterScreen,
    ResizeMode=ResizeMode.NoResize,Topmost=true,Background=ColorBrush("#101014")};
   var box=new StackPanel{Margin=new Thickness(24)};
   box.Children.Add(new TextBlock{Text="Allow this phone?",FontSize=24,FontWeight=FontWeights.Bold,Foreground=Brushes.White});
   box.Children.Add(new TextBlock{Text=name+" wants to connect to this PC. Only allow a phone you recognize.",FontSize=15,
    TextWrapping=TextWrapping.Wrap,Foreground=ColorBrush("#B8B8C2"),Margin=new Thickness(0,8,0,14)});
   var row=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right};
   foreach(var pair in new[]{new[]{"Deny","deny"},new[]{"Allow once","once"},new[]{"Always allow","always"}}) {
    var b=new Button{Content=pair[0],Padding=new Thickness(9,6,9,6),Margin=new Thickness(4,0,0,0)};
    string value=pair[1];b.Click+=(s,e)=>{choice=value;win.Close();};row.Children.Add(b);
   }
   box.Children.Add(row);win.Content=box;win.ShowDialog();return choice;
  }
 }
}
