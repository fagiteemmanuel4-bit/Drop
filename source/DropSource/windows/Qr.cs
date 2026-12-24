using System;
using System.Collections.Generic;
using System.Text;
using System.Windows.Media;
using System.Windows.Media.Imaging;
class Qr {
const int N=37;
static int Mul(int x,int y){int z=0;for(int i=7;i>=0;i--){z=(z<<1)^((z>>7)*0x11D);z^=((y>>i)&1)*x;}return z;}
static byte[] Encode(string s){var bits=new List<int>();Action<int,int> add=(v,n)=>{for(int i=n-1;i>=0;i--)bits.Add((v>>i)&1);};var data=Encoding.UTF8.GetBytes(s);if(data.Length>106)throw new Exception();add(4,4);add(data.Length,8);foreach(byte b in data)add(b,8);add(0,Math.Min(4,864-bits.Count));while(bits.Count%8!=0)bits.Add(0);var bytes=new List<byte>();for(int i=0;i<bits.Count;i+=8){int b=0;for(int j=0;j<8;j++)b=b*2+bits[i+j];bytes.Add((byte)b);}int pad=0;while(bytes.Count<108)bytes.Add((byte)((pad++%2==0)?236:17));
int[] gen=new int[26];gen[25]=1;int root=1;for(int i=0;i<26;i++){for(int j=0;j<26;j++){gen[j]=Mul(gen[j],root);if(j+1<26)gen[j]^=gen[j+1];}root=Mul(root,2);}int[] rem=new int[26];foreach(int b in bytes){int f=b^rem[0];for(int j=0;j<26;j++)rem[j]=(j+1<26?rem[j+1]:0)^Mul(gen[j],f);}foreach(int v in rem)bytes.Add((byte)v);return bytes.ToArray();}
public static BitmapSource Make(string s){bool[,] m=new bool[N,N], used=new bool[N,N];Action<int,int,bool> set=(x,y,v)=>{if(x>=0&&y>=0&&x<N&&y<N){m[y,x]=v;used[y,x]=true;}};
for(int i=0;i<N;i++){set(6,i,i%2==0);set(i,6,i%2==0);}
foreach(var p in new[]{new[]{3,3},new[]{N-4,3},new[]{3,N-4}}){for(int dy=-4;dy<=4;dy++)for(int dx=-4;dx<=4;dx++){int d=Math.Max(Math.Abs(dx),Math.Abs(dy));set(p[0]+dx,p[1]+dy,d!=2&&d!=4);}}
for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)set(30+x,30+y,Math.Max(Math.Abs(x),Math.Abs(y))!=1);
int fmt=0x77c4;Func<int,bool> bit=i=>((fmt>>i)&1)!=0;
for(int i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(int i=9;i<15;i++)set(14-i,8,bit(i));for(int i=0;i<8;i++)set(N-1-i,8,bit(i));for(int i=8;i<15;i++)set(8,N-15+i,bit(i));set(8,N-8,true);
byte[] data=Encode(s);int k=0;bool up=true;for(int right=N-1;right>=1;right-=2){if(right==6)right=5;for(int v=0;v<N;v++){int y=up?N-1-v:v;for(int j=0;j<2;j++){int x=right-j;if(used[y,x])continue;bool b=k<data.Length*8&&((data[k>>3]>>(7-(k&7)))&1)!=0;k++;m[y,x]=b^((x+y)%2==0);}}up=!up;}
int scale=8, border=4, size=(N+border*2)*scale;byte[] pixels=new byte[size*size];for(int y=0;y<size;y++)for(int x=0;x<size;x++){int xx=x/scale-border,yy=y/scale-border;pixels[y*size+x]=(byte)(xx>=0&&yy>=0&&xx<N&&yy<N&&m[yy,xx]?0:255);}return BitmapSource.Create(size,size,96,96,PixelFormats.Gray8,null,pixels,size);}
}

