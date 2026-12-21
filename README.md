# Kadr 4 · Кадр

Portable video contact sheets, individual frames and animated GIFs for Windows x64.
The interface is available in English, Spanish and Russian.

## Русский

Распакуй папку целиком и открой **Kadr.exe**. Нужны Windows 10/11 x64, .NET Framework 4.8 и установленный Microsoft Edge WebView2 Runtime. Если WebView2 отсутствует, его можно установить отдельно с [сайта Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/). Сама программа не требует установки, Node.js или прав администратора. Сборка не подписана.

1. Перетащи один локальный ролик или нажми Ctrl + O. Язык меняется в правом верхнем углу.
2. Потяни края выделения, перемести весь выделенный отрезок или введи начало и конец, например `03:00` и `06:00`. Кнопки под видео ставят границы по текущей позиции.
3. Задай от 1 до 60 кадров и выбери равномерную выборку или поиск смен сцен. Нажми «Отобрать кадры». Щелчок по миниатюре открывает точную настройку времени. Галочками можно исключить ненужные кадры.
4. Для сетки из десяти кадров выбери 5 × 2 или 2 × 5. Для GIF выбери «Отдельные кадры», отметь минимум два кадра, укажи скорость и нажми «Посмотреть GIF». Кадры в GIF сменяются с одинаковым интервалом. Несколько PNG или JPEG сохраняются в ZIP.

WebView2 воспроизводит совместимые файлы. При проблемах с изображением нажми «Открыть через FFmpeg». Этот режим автоматически включается для неподдерживаемых кодеков, включая многие MP4V и Xvid. В нём предпросмотр идёт без звука с частотой до 12 кадров/с. Для экспорта программа читает исходник заново. Поиск сцен приблизительный, на длинных роликах он медленнее равномерного отбора. Кодек, контейнер, ключевые кадры и частота влияют на точность времени.

Обработка локальная. Интерфейс встроен в EXE, внешние HTTP-запросы страницы блокируются, FFmpeg читает локальные файлы. Программа не ведёт историю видео и не создаёт перекодированную копию всего ролика. При смене языка сохраняется только его код в language.txt рядом с EXE, если папка доступна для записи. Временный профиль WebView2 создаётся в %TEMP% под именем Kadr-… и удаляется при штатном выходе по возможности. Windows, среда WebView2, антивирус, история буфера обмена и синхронизируемые папки могут оставлять следы. Для особо чувствительных материалов используй локальную папку без облачной синхронизации и отключи сеть на время работы.

## English

Extract the entire folder and launch **Kadr.exe**. Requires Windows 10/11 x64, .NET Framework 4.8 and [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). This unsigned build needs no administrator privileges or installer. Keep ffmpeg.exe and the DLLs beside Kadr.exe.

Drop a local video or press Ctrl + O. Drag the handles or enter a range such as 03:00 to 06:00. Extract 1–60 frames, evenly spaced or sampled by scene changes. Click a thumbnail to refine its time. Deselect unwanted frames. Export a grid, single images or ZIP. For an animated GIF, choose Individual frames and select at least two frames. GIF playback uses equal delays.

The WebView2 player handles compatible videos. FFmpeg reads other formats including MP4V and Xvid directly, with silent previews up to 12 fps. Exports read the source again. Scene detection samples up to 360 positions and may miss short cuts. Frame timing is approximate. No automatic uploads, network service or full video conversion. A temporary private WebView2 profile is removed on a best-effort basis at exit. OS traces, clipboard history and exported files can persist. The selected language is stored beside the app if writable.

## Español

Extrae la carpeta completa y abre **Kadr.exe**. Requiere Windows 10/11 x64, .NET Framework 4.8 y [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Esta versión sin firma no necesita instalación ni permisos de administrador.

Arrastra un vídeo local o pulsa Ctrl + O. Ajusta el intervalo con los controles o escribe, por ejemplo, 03:00 y 06:00. Extrae de 1 a 60 fotogramas a intervalos uniformes o por cambios de escena. Pulsa una miniatura para ajustar el momento y desmarca las que quieras excluir. Guarda una cuadrícula, imágenes individuales o un ZIP. Para ver y exportar un GIF, elige Fotogramas individuales y selecciona al menos dos. La animación usa intervalos iguales.

FFmpeg permite leer MP4V y Xvid con una vista previa sin sonido de hasta 12 fps. La exportación usa el original. La detección de escenas y los tiempos son aproximados. No se suben archivos. Al salir, Kadr intenta borrar el perfil temporal de WebView2. El sistema, las carpetas sincronizadas y el portapapeles pueden conservar datos. La aplicación guarda el idioma junto al ejecutable si tiene permiso de escritura.

## Build from source

On Windows x64, install Node.js 22 with npm, the .NET 8 SDK and PowerShell 7. Run `./build.ps1` from PowerShell in a clean source checkout. The build downloads pinned SDK packages and FFmpeg, checks SHA-256, bundles React with esbuild, embeds local resources in the executable and creates `out/Kadr-4.0-Windows-x64.zip`. Only the build requires downloads. The Windows workflow also tests a synthetic MPEG-4 clip and launches the WebView2 window in self-test mode.

For decoder tests, put FFmpeg on PATH and run `dotnet run --project tests/DecoderTest.csproj -- path/to/local-video.mp4` with a clip at least one second long. No sample video is included. See licenses/NOTICE.txt for third-party components. Kadr makes no claim to the rights of third-party projects.
