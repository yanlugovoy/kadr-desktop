import { t } from './locale';
// Only WebView2 can turn a user-selected File into a native file handle.
// The renderer never gets a filesystem path or a command line.
let nextId = 0;
const pending = new Map();
const bridge = window.chrome?.webview;

bridge?.addEventListener('message', ({ data }) => {
  const request = pending.get(data.id);
  if (!request) return;
  if (data.jpg) return request.onFrame(data);
  if (data.error) {
    request.finish(
      null,
      Error(
        data.error === 'missing'
          ? t('Не найден ffmpeg.exe. Распакуй архив целиком.')
          : t('FFmpeg не смог прочитать видео. Проверь файл и кодек.'),
      ),
    );
  } else request.finish(data);
});

export function request(file, action, signal, time = 0, side = 0, onFrame) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    if (!bridge?.postMessageWithAdditionalObjects)
      throw Error(t('Запусти Kadr.exe с актуальной версией WebView2.'));
    const id = ++nextId;
    function finish(result, error) {
      signal.removeEventListener('abort', cancel);
      pending.delete(id);
      if (error) reject(error);
      else resolve(result);
    }
    function cancel() {
      finish(null, signal.reason);
      bridge.postMessage({ action: 'cancel', id });
    }
    pending.set(id, { finish, onFrame });
    signal.addEventListener('abort', cancel, { once: true });
    try {
      bridge.postMessageWithAdditionalObjects({ id, action, time, side }, [file]);
    } catch (error) {
      finish(null, error);
    }
  });
}

export async function nativeFrame(file, time, signal, side = 0) {
  const { png } = await request(file, 'frame', signal, time, side);
  const image = new Image();
  image.src = 'data:image/png;base64,' + png;
  await image.decode();
  signal.throwIfAborted();
  return image;
}
