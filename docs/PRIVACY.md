# Privacy and offline use

[Home](../README.md) · [Русский](README.ru.md) · [Español](README.es.md)

## Data handling

- Video files remain local. WebView2 opens browser-compatible video, and FFmpeg decodes other local formats. Exported images are written where the user chooses.
- The HTML, JavaScript and CSS are packaged inside Kadr.exe. External HTTP(S) page requests are blocked in the WebView2 host. There is no Kadr account, analytics service or video-upload feature.
- FFmpeg is launched as a separate process with a local-file protocol whitelist. Frame data is supplied to the interface through local messages.
- The selected language is the only application preference saved next to Kadr.exe (language.txt).
- Each session uses a temporary private WebView2 profile in %TEMP%. The program attempts to remove that profile on normal exit. Crashes or locks may leave it behind.

## Limits

Local processing does not guarantee that the operating system cannot retain or share data. Consider Windows diagnostics, WebView2 background activity, antivirus, recent-file lists, thumbnails, the clipboard, swap and crash dumps. Avoid cloud-synced folders for sensitive media and exported images. Clearing the video does not erase existing exports or clipboard history.

## Network isolation

Kadr.exe and ffmpeg.exe can be blocked using Windows Firewall rules for both incoming and outgoing traffic, across all network profiles. Rules are tied to the executable path and must be updated if the portable folder moves.

WebView2 runs additional processes, including msedgewebview2.exe. Blocking only Kadr.exe and ffmpeg.exe does not isolate those processes. Since the installed runtime is shared with other apps, blocking it globally may affect them, and its executable location can change with runtime updates.

For stronger isolation, use a virtual machine without network access or Windows Sandbox with networking disabled (supported Windows editions only). The guest still needs a compatible WebView2 Runtime. Share only necessary files and avoid exposing private directories or synchronized folders.

Microsoft documentation:
- [Windows Firewall configuration](https://learn.microsoft.com/windows/security/operating-system-security/network-security/windows-firewall/configure-with-command-line)
- [WebView2 process model](https://learn.microsoft.com/microsoft-edge/webview2/concepts/process-model)
- [Windows Sandbox configuration](https://learn.microsoft.com/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file)
