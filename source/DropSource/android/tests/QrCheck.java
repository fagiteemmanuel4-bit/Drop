import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.io.File;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
public class QrCheck {
 public static void main(String[] args)throws Exception{
  BufferedImage im=ImageIO.read(new File(args[0]));int w=im.getWidth(),h=im.getHeight();
  int[] p=im.getRGB(0,0,w,h,null,0,w);
  Result r=new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(w,h,p))));
  String expected="drop://pair/192.168.1.24/47832/0123456789abcdef/"+new String(new char[43]).replace('\0','A');
  if(!expected.equals(r.getText()))throw new Exception("Unexpected QR content: "+r.getText());
  System.out.println("PASS QR decodes to the expected pairing link");
 }
}
