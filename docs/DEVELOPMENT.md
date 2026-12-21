# Development

[Home](../README.md)

## Directory structure

| Path | Purpose |
| --- | --- |
| `src/` | React components, translations, sampling, image and GIF/ZIP output |
| `native/` | WinForms host, WebView2 message bridge, FFmpeg decoder, Windows manifest and icon |
| `tests/` | Decoder integration test |
| `docs/` | User guides, privacy documentation and screenshots |
| `licenses/` | Third-party notices and license texts |
| `.github/workflows/` | Windows build, tests and packaging |
| `build.ps1`, `build.cjs`, `compile.cjs` | Dependency download, UI bundling and Windows compilation |

## Build on Windows

Install Node.js 22, .NET 8 SDK and PowerShell 7. The WebView2 Runtime is needed to launch the app and run the desktop smoke test.

From the repository root in PowerShell:

```powershell
./build.ps1
```

The build downloads pinned SDK packages and native FFmpeg, checks SHA-256, installs npm dependencies with the lockfile, bundles React with esbuild and embeds resources into the Windows executable. It writes the portable folder to `out/Kadr/` and an archive to `out/`. The `build/`, `out/`, `node_modules/` and generated `app.js` paths are ignored by Git.

The build uses internet access to obtain dependencies. Running the application does not require the build tools or downloads once the required runtime is installed.

## Tests

With FFmpeg on PATH, use a synthetic local video:

```powershell
ffmpeg -v error -f lavfi -i testsrc2=size=320x180:rate=10 -t 3 -c:v mpeg4 -vtag mp4v build/test.mp4
dotnet run --project tests/DecoderTest.csproj -- build/test.mp4
```

The Windows workflow also starts Kadr with `--self-test` to verify that the WebView2 window initializes. Neither test sends media to an online service. Never commit personal media or exported frames.

## Releases

A normal push to main builds, tests and uploads a portable archive as a temporary GitHub Actions artifact. To publish a stable release, use the manual workflow option **Publish a release from package.json version**. A version must not already have a release. The workflow publishes only after its Windows tests succeed. Version numbers come from `package.json`.

Screenshots in the documentation show locally generated FFmpeg test patterns, using the React interface with a test bridge.
