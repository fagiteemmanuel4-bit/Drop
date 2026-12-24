param(
 [Parameter(Mandatory=$true)][string]$AndroidApk,
 [string]$OutputDirectory = "$PSScriptRoot\..\build\windows"
)
$ErrorActionPreference='Stop'
$fx="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$csc="$fx\csc.exe"
$wpf="$fx\WPF"
$out=[IO.Path]::GetFullPath($OutputDirectory)
$stage=Join-Path $out ("payload-"+[Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force $stage | Out-Null
Copy-Item "$PSScriptRoot\assets" $stage -Recurse
Copy-Item "$PSScriptRoot\Window.xaml" $stage
New-Item -ItemType Directory -Force "$stage\engine" | Out-Null
if(!$env:DROP_NODE_EXE){throw "Set DROP_NODE_EXE to the official Node.js 24 Windows executable"}
$node=(Resolve-Path $env:DROP_NODE_EXE).Path
Copy-Item $node "$stage\engine\DropEngine.exe"
Copy-Item "$PSScriptRoot\engine\server.cjs" "$stage\engine\server.cjs"
Copy-Item "$PSScriptRoot\engine\bootstrap.html" "$stage\engine\bootstrap.html"
$license=Join-Path "$PSScriptRoot\engine" "NODE-LICENSE.txt"
if(!(Test-Path $license)){throw "Node.js LICENSE is required beside node.exe"}
Copy-Item $license "$stage\engine\NODE-LICENSE.txt"
Copy-Item (Resolve-Path $AndroidApk).Path (Join-Path $stage "Drop-Android.apk")
& $csc /nologo /target:winexe "/out:$stage\Drop.exe" "/win32icon:$PSScriptRoot\assets\drop.ico" "/reference:$wpf\PresentationFramework.dll" "/reference:$wpf\PresentationCore.dll" "/reference:$wpf\WindowsBase.dll" /reference:System.Xaml.dll /reference:System.Core.dll /reference:System.Security.dll /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:Microsoft.CSharp.dll "$PSScriptRoot\DesktopExperience.cs" "$PSScriptRoot\App.cs" "$PSScriptRoot\Protocol.cs" "$PSScriptRoot\Qr.cs" "$PSScriptRoot\AssemblyInfo.cs"
if($LASTEXITCODE -ne 0){throw "Windows app compilation failed"}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $out "payload.zip"
if(Test-Path $zip){Remove-Item -LiteralPath $zip}
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip)
& $csc /nologo /target:winexe "/out:$out\DropSetup.exe" "/win32icon:$PSScriptRoot\assets\drop.ico" "/resource:$zip,payload.zip" "/resource:$PSScriptRoot\Setup.xaml,setup.xaml" "/reference:$wpf\PresentationFramework.dll" "/reference:$wpf\PresentationCore.dll" "/reference:$wpf\WindowsBase.dll" /reference:System.Xaml.dll /reference:System.Core.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll "$PSScriptRoot\SetupWizard.cs"
if($LASTEXITCODE -ne 0){throw "Installer compilation failed"}
Write-Output "Built $out\DropSetup.exe and $stage"



