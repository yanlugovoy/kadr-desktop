<div align="center">
  <img src="docs/images/icon.png" width="80" alt="Kadr icon">

  # Kadr

  **Turn local videos into contact sheets, individual frames and animated GIFs.**

  Windows 10 / 11 · x64 · Portable · English / Русский / Español

  [Download](#download) · [Русский](docs/README.ru.md) · [Español](docs/README.es.md) · [Privacy](docs/PRIVACY.md)
</div>

![Kadr frame selection using a synthetic test video](docs/images/selection.png)

## Features

- Select an exact time range with timeline handles, time fields or the video player.
- Extract 1–60 evenly spaced frames or sample scene changes.
- Preview frames, adjust their timestamps and exclude unwanted images.
- Export PNG or JPEG contact sheets, separate frames in a ZIP or looping GIFs.
- Read MP4, WebM, AVI and many other formats, including MPEG-4 Part 2 (MP4V and Xvid), via native FFmpeg.
- Copy a still image to the clipboard. Change the UI language at any time.

Kadr is useful for describing a clip to a vision model, preparing a reference board or reviewing footage. No account or online inference service is required.

## Download

1. Open [Releases](https://github.com/yanlugovoy/kadr-desktop/releases) to find packaged versions, or [Actions → Windows portable](https://github.com/yanlugovoy/kadr-desktop/actions/workflows/windows.yml) for the latest successful build.
2. Download the Windows x64 ZIP. If using a workflow artifact, extract the outer ZIP and then the portable archive inside it.
3. Extract the entire `Kadr` folder and run `Kadr.exe`. Keep FFmpeg and the DLLs beside it.

**Requirements:** Windows 10 or 11 x64, .NET Framework 4.8 and [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). No installer or administrator privileges are required. The executable is unsigned.

## Quick start

1. Drop a video into the window or press **Ctrl + O**.
2. Set the start and end of your clip, for example `03:00` and `06:00`.
3. Choose the frame count and extraction method, then click **Extract frames**.
4. Click thumbnails to adjust timestamps or deselect frames.
5. Choose a grid layout, individual images or GIF, then preview and save.

For GIF export, choose Individual frames with at least two selected frames. GIF playback uses equal delays. The FFmpeg preview runs without sound at up to 12 fps. Scene detection samples up to 360 positions and may miss short cuts. Frame timing is approximate.

<details>
<summary>Contact sheet preview</summary>

![Contact sheet preview from a synthetic test video](docs/images/grid.png)

</details>

## Privacy

Videos are processed locally. The interface is embedded in the executable, and external HTTP(S) page requests are blocked by the application. FFmpeg reads local files directly. The app does not intentionally upload videos, retain a list of opened videos or create a converted copy of the full clip.

WebView2, Windows, clipboard history and exported files can still leave traces. For stronger isolation, see the [privacy and offline guide](docs/PRIVACY.md).

## Development

Kadr uses React, a native C# / WinForms host with WebView2, and a standalone FFmpeg decoder. [Build instructions and project structure](docs/DEVELOPMENT.md) explain the toolchain and tests.

See [CHANGELOG.md](CHANGELOG.md) for version history and [third-party notices](licenses/NOTICE.txt) for bundled components. No license for Kadr's own source code has been selected yet.
