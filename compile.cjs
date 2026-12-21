const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve('build');
const target = path.resolve('out/Kadr');
const web = root + '/web/lib/net462/';
const ref = root + '/ref/build/.NETFramework/v4.8/';
const sdk = execFileSync('dotnet', ['--list-sdks'], { encoding: 'utf8' })
  .trim()
  .split(/\r?\n/)
  .pop()
  .match(/^(\S+) \[(.+)\]/);
const compiler = path.join(sdk[2], sdk[1], 'Roslyn', 'bincore', 'csc.dll');
const libs = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll'];
fs.mkdirSync(target + '/licenses', { recursive: true });
execFileSync(
  'dotnet',
  [
    compiler,
    '-nologo',
    '-deterministic',
    '-nostdlib+',
    '-target:winexe',
    '-platform:x64',
    '-optimize+',
    '-win32icon:native/Kadr.ico',
    '-win32manifest:native/app.manifest',
    '-out:' + target + '/Kadr.exe',
    ...[
      'mscorlib',
      'System',
      'System.Core',
      'System.Windows.Forms',
      'System.Drawing',
      'System.Web.Extensions',
    ].map((name) => '-r:' + ref + name + '.dll'),
    ...libs.map((lib) => '-r:' + web + lib),
    ...['app.js', 'styles.css', 'Kadr.html', 'film.svg'].map(
      (file) => '-resource:' + file + ',' + file,
    ),
    'native/App.cs',
    'native/Decoder.cs',
  ],
  { stdio: 'inherit' },
);
for (const lib of libs) fs.copyFileSync(web + lib, target + '/' + lib);
fs.copyFileSync(
  root + '/web/runtimes/win-x64/native/WebView2Loader.dll',
  target + '/WebView2Loader.dll',
);
fs.cpSync('licenses', target + '/licenses', { recursive: true });
for (const file of ['LICENSE.txt', 'NOTICE.txt'])
  fs.copyFileSync(root + '/web/' + file, target + '/licenses/WebView2-' + file);
const ff = root + '/ffmpeg-9.1-essentials_build';
fs.copyFileSync(ff + '/bin/ffmpeg.exe', target + '/ffmpeg.exe');
fs.copyFileSync(ff + '/LICENSE', target + '/licenses/FFmpeg-GPLv3.txt');
fs.copyFileSync(ff + '/README.txt', target + '/licenses/FFmpeg-build.txt');
fs.copyFileSync('README.md', target + '/README.md');
fs.copyFileSync('CHANGELOG.md', target + '/CHANGELOG.md');
fs.cpSync('docs', target + '/docs', { recursive: true });
