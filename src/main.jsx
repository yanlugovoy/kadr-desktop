import { t, getLanguage, changeLanguage } from './locale';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Timeline } from './Timeline';
import { Settings, defaults } from './Settings';
import { Editor, Preview, Modal } from './Dialogs';
import { openMovie, videoTask, extractFrames } from './media';
import { planExport, saveAll, renderFile, copyPage } from './output';
import { formatTime, pad } from './time';

function Header({ clear, busy, language, onLanguage }) {
  const [info, setInfo] = useState(false);
  return (
    <header>
      <div className="wrap bar">
        <div className="row logo">
          <svg width="33" height="33" viewBox="0 0 34 34" fill="none" aria-hidden="true">
            <rect width="34" height="34" rx="9" fill="currentColor" />
            <path stroke="#271a12" strokeWidth="2.4" d="M6 13V7h7m8 0h7v6m0 8v6h-7m-8 0H6v-6" />
            <path fill="#271a12" d="M14 11l9 6-9 6z" />
          </svg>
          {language === 'ru' ? 'Кадр' : 'Kadr'}
          <span className="sub">{t('Раскадровка видео')}</span>
        </div>
        <div className="row">
          <select
            id="language"
            aria-label={t('Язык')}
            value={language}
            disabled={busy}
            onChange={(e) => onLanguage(e.target.value)}
          >
            <option value="ru">Русский</option>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
          <button
            id="privacy"
            className="flat"
            onClick={() => setInfo(true)}
            aria-label={t('Локальный режим')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <rect x="4" y="10" width="16" height="12" rx="3" />
              <path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v3" />
            </svg>
            {t('Локальный режим')}
          </button>
          {clear && (
            <button id="clear" className="flat" disabled={busy} onClick={clear}>
              {t('Очистить')}
            </button>
          )}
        </div>
        {info && (
          <Modal id="info" onClose={() => setInfo(false)}>
            <h2>{t('Локальный режим')}</h2>
            <p>
              {t(
                'Видео обрабатывается на этом компьютере. Приложение не отправляет файлы в сеть и не ведёт список открытых видео.',
              )}
            </p>
            <p>
              {t(
                'FFmpeg читает кадры из оригинала. Предпросмотр FFmpeg идёт без звука с частотой до 12 кадров в секунду.',
              )}
            </p>
            <p>
              {t(
                'При выходе Кадр пытается удалить временный профиль WebView2. После сбоя могут остаться временные данные. Очистка не удаляет экспортированные файлы и историю буфера обмена.',
              )}
            </p>
            <button className="wide" onClick={() => setInfo(false)}>
              {t('Закрыть')}
            </button>
          </Modal>
        )}
      </div>
    </header>
  );
}

function Gallery({ frames, setFrames, edit }) {
  function select(selected) {
    setFrames(frames.map((f) => ({ ...f, selected })));
  }
  return (
    <div id="results">
      <div className="bar" id="actions">
        <strong id="pickTitle">
          {t('Выбрано')} {frames.filter((f) => f.selected).length} {t('из')} {frames.length}
        </strong>
        <div className="row">
          <button id="all" className="flat" onClick={() => select(true)}>
            {t('Выбрать все')}
          </button>
          <button id="none" className="flat" onClick={() => select(false)}>
            {t('Снять выбор')}
          </button>
        </div>
      </div>
      <div id="frames">
        {frames.map((frame, index) => (
          <div key={frame.id} className={frame.selected ? 'tile' : 'tile off'}>
            <button className="pic" title={t('Изменить момент')} onClick={() => edit(index)}>
              <img alt={t('Кадр') + ' ' + (index + 1)} src={frame.preview} />
            </button>
            <span className="tag">{pad(index + 1)}</span>
            <label>
              <input
                type="checkbox"
                checked={frame.selected}
                onChange={() =>
                  setFrames(frames.map((f) => (f === frame ? { ...f, selected: !f.selected } : f)))
                }
              />
              {formatTime(frame.time, true)}
            </label>
          </div>
        ))}
      </div>
      <small id="tip">
        {t('Нажми на миниатюру, чтобы изменить момент. Сними галочку, чтобы исключить кадр.')}
      </small>
    </div>
  );
}

function App() {
  const [language, setLanguage] = useState(getLanguage);
  function onLanguage(value) {
    changeLanguage(value);
    window.chrome?.webview?.postMessage({ action: value });
    setLanguage(value);
    setMessage('');
  }
  const [movie, setMovie] = useState(null);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [frames, setFrames] = useState([]);
  const [settings, setSettings] = useState(defaults);
  const [selection, setSelection] = useState('');
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);
  const [page, setPage] = useState(0);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState('');
  const [dragging, setDragging] = useState(false);
  const player = useRef(null);
  const job = useRef(null);
  const input = useRef(null);
  const api = useRef(null);
  const key = [range.start, range.end, settings.method, settings.count].join('/');
  const ready = !!movie && !range.error && key === selection;
  const plan = ready ? planExport(movie, frames, settings) : null;
  const busy = !!progress;
  const currentPage = plan ? Math.max(0, Math.min(page, plan.pages - 1)) : 0;

  useEffect(() => () => movie?.dispose(), [movie]);

  function clear() {
    setMovie(null);
    setFrames([]);
    setPage(0);
    setSelection('');
    setEditing(null);
    setPreview(null);
    setExpanded(true);
    setMessage('');
  }
  useEffect(() => {
    function leave() {
      job.current?.abort();
      clear();
    }
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, []);

  async function run(action) {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    player.current?.pause();
    setMessage('');
    function report(text, fraction = 0) {
      setProgress({ text, fraction });
    }
    report(t('Подготовка…'));
    try {
      await action({ signal: controller.signal, progress: report });
    } catch (error) {
      setEditing(null);
      setPreview(null);
      setMessage(
        controller.signal.aborted
          ? t('Операция отменена.')
          : error.message || t('Ошибка обработки видео.'),
      );
    } finally {
      job.current = null;
      setProgress(null);
    }
  }

  function load(file, force = false) {
    if (!file || job.current || preview || editing !== null || document.querySelector('dialog[open]'))
      return;
    run(async (task) => {
      const next = await openMovie(file, force, task);
      if (task.signal.aborted) {
        next.dispose();
        return;
      }
      clear();
      setRange({ start: 0, end: next.duration });
      setMovie(next);
    });
  }
  // Перетаскивание файла доступно также при открытом ролике.
  api.current = load;
  useEffect(() => {
    function keyboard(event) {
      if (
        event.ctrlKey &&
        event.code === 'KeyO' &&
        !job.current &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault();
        input.current?.click();
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, []);
  useEffect(() => {
    let depth = 0;
    function enter(event) {
      event.preventDefault();
      depth++;
      if (!job.current && event.dataTransfer.types.includes('Files')) setDragging(true);
    }
    function leave() {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    }
    function over(event) {
      event.preventDefault();
    }
    function drop(event) {
      event.preventDefault();
      depth = 0;
      setDragging(false);
      if (event.dataTransfer.files.length === 1) api.current(event.dataTransfer.files[0]);
      else setMessage(t('Выбери одно видео.'));
    }
    const listeners = { dragenter: enter, dragleave: leave, dragover: over, drop };
    for (const [name, fn] of Object.entries(listeners)) window.addEventListener(name, fn);
    return () => {
      for (const [name, fn] of Object.entries(listeners)) window.removeEventListener(name, fn);
    };
  }, []);

  function extract() {
    run(async (task) => {
      const list = await extractFrames(
        range,
        settings.count,
        settings.method,
        videoTask(movie, range, task),
      );
      task.signal.throwIfAborted();
      setFrames(list);
      setSelection(key);
      setPage(0);
      setExpanded(false);
    });
  }
  function applyEdit(time) {
    run(async (task) => {
      const image = await videoTask(movie, range, task).thumbnail(time);
      setFrames(
        frames
          .map((frame, i) => (i === editing ? { ...frame, time, preview: image } : frame))
          .sort((a, b) => a.time - b.time),
      );
      setEditing(null);
    });
  }
  function output(action) {
    if (!plan || plan.error) return;
    run((task) => action({ ...plan, ...videoTask(movie, range, task) }));
  }
  function show(index) {
    output(async (options) => {
      const file = await renderFile(options, index);
      setPreview({ ...file, page: index });
      setPage(index);
    });
  }
  function closeModal() {
    job.current?.abort();
    setEditing(null);
    setPreview(null);
  }
  const choose = () => input.current.click();
  return (
    <>
      <Header language={language} onLanguage={onLanguage} clear={movie ? clear : null} busy={busy} />
      <main className="wrap">
        <section id="left">
          <input
            id="file"
            ref={input}
            hidden
            type="file"
            accept="video/*,.mp4,.mp4v,.m4v,.webm,.mov,.avi,.mkv,.mpg,.mpeg,.wmv,.flv,.ts,.3gp,.vob"
            onChange={(event) => {
              load(event.target.files[0]);
              event.target.value = '';
            }}
          />
          {message && (
            <div id="note" role="status">
              {message}
            </div>
          )}
          {busy && (
            <div id="progress">
              <div className="bar">
                <span>{progress.text}</span>
                <button id="cancel" className="flat" onClick={() => job.current?.abort()}>
                  {t('Отменить')}
                </button>
              </div>
              <progress value={progress.fraction} max="1" />
            </div>
          )}
          {!movie ? (
            <div id="drop">
              <img id="art" src="film.svg" alt="" />
              <h1>{t('Перетащи видео сюда')}</h1>
              <p>{t('Или выбери файл на компьютере')}</p>
              <button id="choose" className="primary" disabled={busy} onClick={choose}>
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                >
                  <path d="M3 19V5a1 1 0 0 1 1-1h6l3 3h7a1 1 0 0 1 1 1v3H6l-3 8h17l3-8h-3" />
                </svg>
                {t('Выбрать видео')}
              </button>
              <small>{t('MP4, MP4V, AVI, MKV, MOV, WebM и другие форматы')}</small>
            </div>
          ) : (
            <div id="work" inert={busy}>
              <div className="bar">
                <div id="source">
                  <h2 id="filename" title={movie.file.name}>
                    {movie.file.name}
                  </h2>
                  <small id="meta">
                    {movie.decoder.videoWidth} × {movie.decoder.videoHeight} ·{' '}
                    {formatTime(movie.duration)} ·{' '}
                    {movie.converted ? t('FFmpeg · без звука') : 'WebView2'}
                  </small>
                </div>
                <button id="change" onClick={choose}>
                  {t('Заменить')}
                </button>
              </div>
              {!movie.converted && (
                <button className="flat" id="force" onClick={() => load(movie.file, true)}>
                  {t('Открыть через FFmpeg')}
                </button>
              )}
              <Timeline
                key={movie.url}
                {...{ movie, player, range, setRange, ready, expanded, setExpanded, extract }}
                count={settings.count}
              />
              {ready && (
                <Gallery
                  frames={frames}
                  setFrames={setFrames}
                  edit={(index) => {
                    player.current?.pause();
                    setEditing(index);
                  }}
                />
              )}
            </div>
          )}
        </section>
        <Settings
          settings={settings}
          setSettings={setSettings}
          plan={plan}
          page={currentPage}
          setPage={setPage}
          busy={busy}
          onSave={() => output(saveAll)}
          onPreview={show}
          onCopy={() =>
            output(async (options) => {
              await copyPage(options, currentPage);
              setMessage(t('Изображение скопировано. Вставь его в чат сочетанием Ctrl + V.'));
            })
          }
        />
      </main>
      {dragging && <div id="overlay">{t('Отпусти видео здесь')}</div>}
      {preview && plan && (
        <Preview file={preview} plan={plan} busy={busy} onPreview={show} onClose={closeModal} />
      )}
      {editing !== null && movie && (
        <Editor
          movie={movie}
          range={range}
          index={editing}
          frame={frames[editing]}
          busy={busy}
          onClose={closeModal}
          onApply={applyEdit}
        />
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
