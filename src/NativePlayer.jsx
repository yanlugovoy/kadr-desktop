import { t } from './locale';
import { useState, useEffect, useRef, useImperativeHandle } from 'react';
import { request, nativeFrame } from './codec';
import { clamp } from './time';

export function Still({ file, time, id, alt }) {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const job = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const image = await nativeFrame(file, time, job.signal, 960);
        setError('');
        setSrc(image.src);
      } catch (e) {
        if (!job.signal.aborted) setError(e.message);
      }
    }, 75);
    return () => {
      clearTimeout(timer);
      job.abort();
    };
  }, [file, time]);
  return error ? <small role="alert">{error}</small> : <img id={id} src={src || undefined} alt={alt} />;
}

export function NativePlayer({ movie, player, position, setPosition }) {
  const [playing, setPlaying] = useState(false);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const job = useRef();
  const last = movie.duration - 1;

  function pause() {
    job.current?.abort();
    setPlaying(false);
  }
  function seek(ms) {
    pause();
    setPosition(clamp(ms, 0, last));
  }
  useImperativeHandle(player, () => ({
    pause,
    get currentTime() {
      return position / 1000;
    },
    set currentTime(seconds) {
      seek(Math.round(seconds * 1000));
    },
  }));
  useEffect(() => () => job.current?.abort(), []);
  async function play() {
    if (playing) return pause();
    const controller = new AbortController();
    job.current = controller;
    setError('');
    setPlaying(true);
    try {
      await request(
        movie.file,
        'play',
        controller.signal,
        position >= last ? 0 : position,
        0,
        ({ jpg, time }) => {
          setSrc('data:image/jpeg;base64,' + jpg);
          setPosition(Math.min(time, last));
        },
      );
      setPosition(last);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (job.current === controller) setPlaying(false);
    }
  }
  return (
    <>
      {playing ? (
        <img id="player" alt="" src={src || undefined} />
      ) : (
        <Still file={movie.file} time={position} id="player" alt="" />
      )}
      <div className="row native-controls">
        <button onClick={play}>{playing ? t('Пауза') : t('Пуск')}</button>
        <input
          type="range"
          min="0"
          max={last}
          step="1"
          value={position}
          aria-label={t('Момент в видео')}
          onChange={(event) => seek(Number(event.target.value))}
        />
      </div>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
