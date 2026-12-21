# Kadr — guía de uso

[English](../README.md) · [Русский](README.ru.md)

Extrae la carpeta completa y abre **Kadr.exe**. Requiere Windows 10/11 x64, .NET Framework 4.8 y [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Esta versión sin firma no necesita instalación ni permisos de administrador.

Arrastra un vídeo local o pulsa Ctrl + O. Ajusta el intervalo con los controles o escribe, por ejemplo, 03:00 y 06:00. Extrae de 1 a 60 fotogramas a intervalos uniformes o por cambios de escena. Pulsa una miniatura para ajustar el momento y desmarca las que quieras excluir. Guarda una cuadrícula, imágenes individuales o un ZIP. Para ver y exportar un GIF, elige Fotogramas individuales y selecciona al menos dos. La animación usa intervalos iguales.

FFmpeg permite leer MP4V y Xvid con una vista previa sin sonido de hasta 12 fps. La exportación usa el original. La detección de escenas y los tiempos son aproximados. No se suben archivos. Al salir, Kadr intenta borrar el perfil temporal de WebView2. El sistema, las carpetas sincronizadas y el portapapeles pueden conservar datos. La aplicación guarda el idioma junto al ejecutable si tiene permiso de escritura.


[Compilaciones de Windows](https://github.com/yanlugovoy/kadr-desktop/actions) · [Privacidad](PRIVACY.md) · [Compilar desde el código fuente](DEVELOPMENT.md)
