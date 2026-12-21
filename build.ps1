$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$ProgressPreference = 'SilentlyContinue'
New-Item -ItemType Directory -Force build | Out-Null
function Get-Dependency($Url, $Name, $Digest, $Target) {
    $archive = Join-Path $PSScriptRoot "build/$Name.zip"
    if (!(Test-Path $archive)) {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile "$archive.part"
        Move-Item "$archive.part" $archive
    }
    if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne $Digest) { throw "Checksum mismatch in $Name" }
    Expand-Archive -LiteralPath $archive -DestinationPath $Target -Force
}
Get-Dependency 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' 'web' 'ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74' 'build/web'
Get-Dependency 'https://api.nuget.org/v3-flatcontainer/microsoft.netframework.referenceassemblies.net48/1.0.3/microsoft.netframework.referenceassemblies.net48.1.0.3.nupkg' 'ref' '8a7e348538e7eb91351696911689f49e3d4f63f8bab517432bbe159b8b1104a2' 'build/ref'
Get-Dependency 'https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.1-essentials_build.zip' 'ffmpeg' 'b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd' 'build'
npm.cmd ci --no-audit --no-fund
if ($LASTEXITCODE) { throw 'Failed to install packages' }
npm.cmd run build
if ($LASTEXITCODE) { throw 'React build failed' }
node compile.cjs
if ($LASTEXITCODE) { throw 'Windows build failed' }
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid package version' }
Compress-Archive -Path out/Kadr -DestinationPath "out/Kadr-$version-Windows-x64.zip" -Force
