param(
 [Parameter(Mandatory=$true)][string]$Sdk,
 [Parameter(Mandatory=$true)][string]$ZxingJar,
 [Parameter(Mandatory=$true)][string]$Keystore,
 [string]$OutputDirectory="$PSScriptRoot\build\drop"
)
$ErrorActionPreference='Stop'
if(!$env:JAVA_HOME -or !$env:DROP_STORE_PASSWORD){throw "Set JAVA_HOME and DROP_STORE_PASSWORD first"}
$sdkPath=(Resolve-Path $Sdk).Path
$jarPath=(Resolve-Path $ZxingJar).Path
$keyPath=(Resolve-Path $Keystore).Path
$out=[IO.Path]::GetFullPath($OutputDirectory)
$tmp=Join-Path $out ("build-"+[Guid]::NewGuid().ToString("N"))
foreach($d in @($tmp,"$tmp\gen","$tmp\classes","$tmp\dex")){New-Item -ItemType Directory -Force $d | Out-Null}
$bt="$sdkPath\build-tools\35.0.0"
$androidJar="$sdkPath\platforms\android-35\android.jar"
function Check-Tool {if($LASTEXITCODE -ne 0){throw "Build tool failed with exit code $LASTEXITCODE"}}
& "$bt\aapt2.exe" compile --dir "$PSScriptRoot\app\src\main\res" -o "$tmp\res.zip";Check-Tool
$manifest=(Get-Content -Raw "$PSScriptRoot\app\src\main\AndroidManifest.xml").Replace('<manifest ','<manifest package="com.drop.local" ')
[IO.File]::WriteAllText("$tmp\AndroidManifest.xml",$manifest,(New-Object Text.UTF8Encoding($false)))
& "$bt\aapt2.exe" link -o "$tmp\base.apk" --manifest "$tmp\AndroidManifest.xml" -I $androidJar --java "$tmp\gen" --min-sdk-version 26 --target-sdk-version 34 --version-code 3 --version-name 1.3.0 "$tmp\res.zip";Check-Tool
$javaFiles=@(Get-ChildItem "$PSScriptRoot\app\src\main\java","$tmp\gen" -Filter '*.java' -Recurse | ForEach-Object FullName)
New-Item -ItemType Directory -Force "$tmp\compiler" | Out-Null
& "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -d "$tmp\compiler" "$PSScriptRoot\Compile.java";Check-Tool
& "$env:JAVA_HOME\bin\java.exe" -cp "$tmp\compiler" Compile $androidJar $jarPath "$tmp\classes" $javaFiles;Check-Tool
& "$env:JAVA_HOME\bin\jar.exe" cf "$tmp\classes.jar" -C "$tmp\classes" .;Check-Tool
& "$bt\d8.bat" --lib $androidJar --min-api 26 --output "$tmp\dex" "$tmp\classes.jar" $jarPath;Check-Tool
& "$env:JAVA_HOME\bin\jar.exe" uf "$tmp\base.apk" -C "$tmp\dex" classes.dex;Check-Tool
& "$bt\zipalign.exe" -f 4 "$tmp\base.apk" "$tmp\aligned.apk";Check-Tool
$keyPass=if($env:DROP_KEY_PASSWORD){$env:DROP_KEY_PASSWORD}else{$env:DROP_STORE_PASSWORD}
$env:DROP_KEY_PASSWORD=$keyPass
$alias=if($env:DROP_KEY_ALIAS){$env:DROP_KEY_ALIAS}else{'drop'}
& "$bt\apksigner.bat" sign --ks $keyPath --ks-key-alias $alias --ks-pass env:DROP_STORE_PASSWORD --key-pass env:DROP_KEY_PASSWORD --out "$out\Drop-Android.apk" "$tmp\aligned.apk";Check-Tool
& "$bt\apksigner.bat" verify --verbose "$out\Drop-Android.apk";Check-Tool
Write-Output "Built $out\Drop-Android.apk"




