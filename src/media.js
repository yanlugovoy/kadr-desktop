import { t } from './locale';
import { nativeFrame, request } from './codec';
import { createCanvas, frameSize, uniformTimes, detectScenes } from './sampling';

function waitForVideo(video, event, signal, start) {
  return new Promise((resolve, reject) => {
    function finish(error) {
      clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', cancel);
      error ? reject(error) : resolve();
    }
    const ok = () => finish();
    const fail = () => finish(Error(t('Браузер не смог прочитать видео.')));
    const cancel = () => finish(signal.reason);
    const timer = setTimeout(() => finish(Error(t('Время ожидания видео истекло.'))), 30000);
    signal.addEventListener('abort', cancel);
    video.addEventListener(event, ok);
    video.addEventListener('error', fail);
    try {
      signal.throwIfAborted();
      start();
    } catch (e) {
      finish(e);
    }
  });
}

async function openSource(file, source, converted, signal) {
  const url = URL.createObjectURL(source);
  const decoder = document.createElement('video');
  decoder.preload = 'auto';
  decoder.muted = true;
  function dispose() {
    decoder.pause();
    decoder.removeAttribute('src');
    decoder.load();
    URL.revokeObjectURL(url);
  }
  try {
    await waitForVideo(decoder, 'loadeddata', signal, () => {
      decoder.src = url;
      decoder.load();
    });
    if (
      !decoder.videoWidth ||
      !decoder.videoHeight ||
      !Number.isFinite(decoder.duration) ||
      decoder.duration <= 0
    )
      throw Error(t('Файл не содержит доступной видеодорожки.'));
    return {
      decoder,
      url,
      converted,
      file,
      dispose,
      duration: Math.max(1, Math.floor(decoder.duration * 1000)),
    };
  } catch (e) {
    dispose();
    throw e;
  }
}

export async function openMovie(file, force, { signal, progress }) {
  if (!force) {
    progress(t('Проверка видео…'), 0);
    try {
      return await openSource(file, file, false, signal);
    } catch {
      signal.throwIfAborted();
    }
  }
  progress(t('Чтение через FFmpeg…'), 0);
  const { duration } = await request(file, 'probe', signal);
  const first = await nativeFrame(file, 0, signal);
  return {
    file,
    duration,
    converted: true,
    url: crypto.randomUUID(),
    decoder: { videoWidth: first.naturalWidth, videoHeight: first.naturalHeight },
    dispose() {},
  };
}

export function videoTask(movie, range, job) {
  const { decoder } = movie;
  const { signal } = job;
  async function seekFrame(time, side = 0) {
    signal.throwIfAborted();
    if (time < range.start || time >= range.end) throw Error(t('Момент находится вне отрезка.'));
    if (movie.converted) return nativeFrame(movie.file, time, signal, side);
    const seconds = time / 1000;
    if (
      decoder.readyState >= 2 &&
      !decoder.seeking &&
      Math.abs(decoder.currentTime - seconds) < 0.00001
    )
      return decoder;
    await waitForVideo(decoder, 'seeked', signal, () => {
      decoder.currentTime = seconds;
    });
    signal.throwIfAborted();
    return decoder;
  }
  async function thumbnail(time) {
    const frame = await seekFrame(time, 432);
    const canvas = createCanvas(...frameSize(decoder, 432));
    try {
      canvas.getContext('2d').drawImage(frame, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.9);
    } finally {
      canvas.width = 0;
    }
  }
  return { ...job, decoder, seekFrame, thumbnail };
}

export async function extractFrames(range, count, method, task) {
  const { start, end } = range;
  const smart = method === 'scene';
  const times = smart ? await detectScenes(start, end, count, task) : uniformTimes(start, end, count);
  const frames = [];
  for (const time of times) {
    const preview = await task.thumbnail(time);
    frames.push({ time, preview, selected: true, id: frames.length });
    const fraction = frames.length / count;
    task.progress(
      t('Кадры ·') + ' ' + frames.length + ' / ' + count,
      smart ? 0.8 + 0.2 * fraction : fraction,
    );
  }
  return frames;
}
