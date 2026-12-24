$ErrorActionPreference = 'Stop'
$archiveDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$parts = Get-ChildItem -LiteralPath $archiveDir -Filter 'Drop-Source-1.3.zip.part*' | Sort-Object Name
if (!$parts) { throw 'No source archive parts found beside this script.' }
$out = Join-Path (Split-Path -Parent $archiveDir) 'Drop-Source-1.3.zip'
$stream = [IO.File]::Create($out)
try {
  foreach ($part in $parts) {
    $inputStream = [IO.File]::OpenRead($part.FullName)
    try { $inputStream.CopyTo($stream) } finally { $inputStream.Dispose() }
  }
} finally { $stream.Dispose() }
Write-Output "Reconstructed $out"
