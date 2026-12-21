import { t } from './locale';
import { Still } from './NativePlayer';
import { useState, useEffect, useRef } from 'react';
import { formatTime, clamp } from './time';
import { download } from './output';

export function Modal({ id, onClose, children }) {
  const ref = useRef();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      id={id}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
export function Editor({ movie, range, frame, index, onClose, onApply, busy }) {
  const [time, setTime] = useState(frame.time);
  const ref = useRef();
  function updateVideo() {
    if (ref.current?.readyState >= 1) ref.current.currentTime = time / 1000;
  }
  useEffect(updateVideo, [time]);
  const move = (step) => setTime(clamp(time + step, range.start, range.end - 1));
  return (
    <Modal id="edit" onClose={onClose}>
      <div className="bar">
        <h2>
          {t('Кадр')} {index + 1}
        </h2>
        <span id="at">{formatTime(time, true)}</span>
      </div>
      {movie.converted ? (
        <Still file={movie.file} time={time} id="screen" alt="" />
      ) : (
        <video
          id="screen"
          ref={ref}
          muted
          playsInline
          preload="auto"
          src={movie.url}
          onLoadedMetadata={updateVideo}
        />
      )}
      <fieldset disabled={busy}>
        <input
          id="scrub"
          aria-label={t('Момент в видео')}
          type="range"
          min={range.start}
          max={range.end - 1}
          step="1"
          value={time}
          onChange={(e) => setTime(+e.target.value)}
        />
        <div className="bar">
          <div className="row">
            <button id="back" onClick={() => move(-100)}>
              {t('−0,1 с')}
            </button>
            <button id="next" onClick={() => move(100)}>
              {t('+0,1 с')}
            </button>
          </div>
          <div className="row">
            <button id="dismiss" className="flat" onClick={onClose}>
              {t('Отмена')}
            </button>
            <button id="apply" className="primary" onClick={() => onApply(time)}>
              {t('Применить')}
            </button>
          </div>
        </div>
      </fieldset>
    </Modal>
  );
}
export function Preview({ file, plan, onClose, onPreview, busy }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const link = URL.createObjectURL(file.blob);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [file]);
  return (
    <Modal id="preview" onClose={onClose}>
      <div className="bar">
        <h2>
          {plan.gif
            ? 'GIF · ' + plan.fps + ' ' + t('кадр/с')
            : t('Изображение') + ' ' + (file.page + 1) + ' ' + t('из') + ' ' + plan.pages}{' '}
          · {(file.blob.size / 1048576).toFixed(2)} {t('МБ')}
        </h2>
        <button id="closePreview" className="flat" onClick={onClose}>
          {t('Закрыть')}
        </button>
      </div>
      {url && <img id="sample" src={url} alt={t('Предпросмотр')} />}
      <div className="bar">
        {!plan.gif && plan.pages > 1 && (
          <>
            <button disabled={busy || file.page === 0} onClick={() => onPreview(file.page - 1)}>
              {t('Назад')}
            </button>
            <button
              disabled={busy || file.page + 1 >= plan.pages}
              onClick={() => onPreview(file.page + 1)}
            >
              {t('Вперёд')}
            </button>
          </>
        )}
        <button
          id="saveOne"
          className="primary"
          disabled={busy}
          onClick={() => download(file.blob, file.name)}
        >
          {t('Сохранить')} {plan.extension.toUpperCase()}
        </button>
      </div>
    </Modal>
  );
}
