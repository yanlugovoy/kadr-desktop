# Optional first publication of the source archive. Requires Git and GitHub CLI.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .git) { throw 'Use this script only in a freshly extracted source archive.' }
Get-Command gh,git | Out-Null
gh auth status --hostname github.com
if ($LASTEXITCODE) {
    gh auth login --hostname github.com --web --git-protocol https
    if ($LASTEXITCODE) { throw 'Sign-in failed' }
}
$owner = gh api user --jq '.login'
if ($LASTEXITCODE -or !$owner) { throw 'Cannot identify GitHub account' }
$files = @(
    '.github/workflows/windows.yml',
    '.gitignore',
    'Kadr.html',
    'README.md',
    'build.cjs',
    'build.ps1',
    'compile.cjs',
    'film.svg',
    'licenses/NOTICE.txt',
    'licenses/react-dom.txt',
    'licenses/react.txt',
    'licenses/scheduler.txt',
    'native/App.cs',
    'native/Decoder.cs',
    'native/Kadr.ico',
    'native/app.manifest',
    'package-lock.json',
    'package.json',
    'publish.ps1',
    'src/Dialogs.jsx',
    'src/NativePlayer.jsx',
    'src/Settings.jsx',
    'src/Timeline.jsx',
    'src/codec.js',
    'src/gif.js',
    'src/locale.js',
    'src/main.jsx',
    'src/media.js',
    'src/output.js',
    'src/sampling.js',
    'src/time.js',
    'src/translations.json',
    'src/zip.js',
    'styles.css',
    'tests/DecoderTest.cs',
    'tests/DecoderTest.csproj'
)
foreach ($file in $files) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing $file" }
}
git init -b main
if ($LASTEXITCODE) { throw 'git init failed' }
git add -- $files
if ($LASTEXITCODE) { throw 'git add failed' }
git -c user.name="$owner" -c user.email="$owner@users.noreply.github.com" commit -m "Build Kadr 4 for Windows with native FFmpeg and three languages"
if ($LASTEXITCODE) { throw 'git commit failed' }
gh repo create "$owner/kadr-desktop" --private --source=. --remote=origin --push
if ($LASTEXITCODE) { throw 'GitHub publication failed. Check GitHub before retrying.' }
