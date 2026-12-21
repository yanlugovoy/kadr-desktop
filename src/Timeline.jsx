import { t } from './locale';
import { NativePlayer } from './NativePlayer';
import { useRef, useState } from 'react';
import { clamp, formatTime, parseTime } from './time';

function RangeTrack({ range, duration, position, onSet }) {
  const { start, end } = range;
  const drag = useRef(null);
  const percent = (value) => (value * 100) / duration + '%';
  function pointer(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return Math.round(((event.clientX - left) * duration) / width);
  }
  function change(edge, value) {
    if (edge === 'start') onSet(clamp(value, 0, end - 1), end, 0);
    else onSet(start, clamp(value, start + 1, duration), 1);
  }
  function move(event) {
    if (drag.current?.id !== event.pointerId) return;
    const { edge, length, offset } = drag.current;
    const ms = pointer(event) + offset;
    if (edge === 'both') {
      const left = clamp(ms, 0, duration - length);
      onSet(left, left + length, 0);
    } else change(edge, ms);
  }
  function begin(event) {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    const time = pointer(event);
    let edge = event.target.dataset.edge;
    if (event.target.id === 'selection' && end - start < duration) edge = 'both';
    const offset = edge ? (edge === 'end' ? end : start) - time : 0;
    if (!edge) edge = Math.abs(time - start) < Math.abs(time - end) ? 'start' : 'end';
    if (event.target.dataset.edge) event.target.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, edge, offset, length: end - start };
    move(event);
  }
  function key(event, edge) {
    const value = edge === 'start' ? start : end;
    const step = event.shiftKey ? 10000 : 1000;
    const keys = {
      ArrowLeft: value - step,
      ArrowRight: value + step,
      ArrowDown: value - step,
      ArrowUp: value + step,
      Home: 0,
      End: duration,
    };
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      change(edge, keys[event.key]);
    }
  }
  return (
    <>
      <div
        id="track"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={(event) => {
          move(event);
          drag.current = null;
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div id="rail">
          <div id="selection" style={{ left: percent(start), right: percent(duration - end) }} />
          <span id="cursor" style={{ left: percent(position) }} />
        </div>
        {['start', 'end'].map((edge, i) => (
          <button
            key={edge}
            id={edge + 'Handle'}
            data-edge={edge}
            className="handle"
            role="slider"
            aria-label={i ? t('Конец фрагмента') : t('Начало фрагмента')}
            aria-valuemin={i ? start + 1 : 0}
            aria-valuemax={i ? duration : end - 1}
            aria-valuenow={range[edge]}
            aria-valuetext={formatTime(range[edge])}
            style={{ left: percent(range[edge]) }}
            onKeyDown={(e) => key(e, edge)}
          />
        ))}
      </div>
      <div className="bar scale">
        <span>00:00</span>
        <span>{formatTime(duration)}</span>
      </div>
    </>
  );
}

export function Timeline({
  movie,
  player,
  range,
  setRange,
  ready,
  count,
  extract,
  expanded,
  setExpanded,
}) {
  const { duration } = movie;
  const [position, setPosition] = useState(0);
  const [fields, setFields] = useState(['00:00', formatTime(duration)]);
  function update(start, end, index = null, typed = null) {
    if (typed) setFields(typed);
    let error = '';
    if (start === null || end === null) error = t('Введи время в формате 03:00 или 01:03:00.500.');
    else if (end > duration || start > duration)
      error = t('Длительность видео —') + ' ' + formatTime(duration) + '.';
    else if (start >= end) error = t('Начало должно быть раньше конца.');
    if (error) {
      setRange({ ...range, error });
      return;
    }
    if (!typed) setFields([formatTime(start), formatTime(end)]);
    setRange({ start, end, error: '' });
    if (index !== null) {
      player.current.pause();
      player.current.currentTime = (index ? end - 1 : start) / 1000;
    }
  }
  function editField(i, value) {
    const next = fields.slice();
    next[i] = value;
    update(parseTime(next[0]), parseTime(next[1]), i, next);
  }
  function mark(i) {
    const time = Math.round(player.current.currentTime * 1000);
    player.current.pause();
    update(i ? range.start : time, i ? time : range.end);
  }
  function input(i) {
    return (
      <label>
        {i ? t('Конец') : t('Начало')}
        <input
          id={i ? 'endTime' : 'startTime'}
          value={fields[i]}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => editField(i, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') update(range.start, range.end);
            if (['Enter', 'Escape'].includes(event.key)) event.target.blur();
          }}
          onBlur={() => {
            if (!range.error) setFields([formatTime(range.start), formatTime(range.end)]);
          }}
        />
      </label>
    );
  }
  return (
    <section id="clip">
      <div className="bar">
        <h2>{t('Фрагмент видео')}</h2>
        <button className="flat" onClick={() => update(0, duration)}>
          {t('Весь ролик')}
        </button>
      </div>
      <details
        id="playerPanel"
        open={expanded}
        onToggle={(e) => {
          setExpanded(e.currentTarget.open);
          if (!e.currentTarget.open) player.current?.pause();
        }}
      >
        <summary>{t('Видеоплеер')}</summary>
        {movie.converted ? (
          <NativePlayer {...{ movie, player, position, setPosition }} />
        ) : (
          <video
            ref={player}
            src={movie.url}
            id="player"
            controls
            controlsList="nodownload noremoteplayback"
            muted
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            onTimeUpdate={(e) => setPosition(Math.round(e.target.currentTime * 1000))}
          />
        )}
        <div className="bar marks">
          <button onClick={() => mark(0)}>{t('Начало здесь')}</button>
          <output id="position">{formatTime(position, true)}</output>
          <button onClick={() => mark(1)}>{t('Конец здесь')}</button>
        </div>
      </details>
      <RangeTrack {...{ range, duration, position }} onSet={update} />
      <div className="time-fields">
        {input(0)}
        <div className="length">
          {t('Длительность')}
          <output id="clipLength">{range.error ? '—' : formatTime(range.end - range.start)}</output>
        </div>
        {input(1)}
      </div>
      {range.error && (
        <small id="rangeError" role="alert">
          {range.error}
        </small>
      )}
      <div className="bar submit">
        <small id="clipInfo">
          {ready ? t('Повторный отбор заменит ручные правки.') : t('Кадров в выборке —') + ' ' + count}
        </small>
        <button
          id="refresh"
          className={ready ? '' : 'primary'}
          disabled={!!range.error}
          onClick={extract}
        >
          {ready ? t('Отобрать заново') : t('Отобрать кадры')}
        </button>
      </div>
    </section>
  );
}
