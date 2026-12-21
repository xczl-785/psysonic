param([switch]$PrepareOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$version = '0.65.0'
$archiveHash = 'AB3774892FFFA92EFAF7866A3B64125B8CAC2E84C1CF56ED031E8953CF5AF7D8'
$exeHash = '144CCF386F4F705F1737282BD373AB53BD0BE7643CD83FD876D0B63B050C10D1'
$bin = Join-Path $PSScriptRoot "bin\$version"
$exe = Join-Path $bin 'navidrome.exe'
if (!(Test-Path -LiteralPath $exe)) {
    $url = "https://github.com/navidrome/navidrome/releases/download/v$version/navidrome_${version}_windows_amd64.zip"
    New-Item -ItemType Directory -Force -Path $bin | Out-Null
    $zip = Join-Path $bin 'navidrome.zip'
    Write-Host "Downloading Navidrome $version from GitHub..."
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
    if ((Get-FileHash -LiteralPath $zip).Hash -ne $archiveHash) { throw 'Archive SHA256 mismatch.' }
    Expand-Archive -LiteralPath $zip -DestinationPath $bin -Force
    Remove-Item -LiteralPath $zip
}
if ((Get-FileHash -LiteralPath $exe).Hash -ne $exeHash) { throw 'Navidrome executable SHA256 mismatch.' }
New-Item -ItemType Directory -Force -Path 'data','music' | Out-Null
if ($PrepareOnly) { return }
Write-Host 'Open http://127.0.0.1:4533 in your browser. Press Ctrl+C here to stop.'
& $exe --configfile "$PSScriptRoot\navidrome.toml" --address 127.0.0.1 --port 4533
exit $LASTEXITCODE
