import { t, getLanguage } from './locale';
import { useState } from 'react';

const layouts = ['1x1', '2x2', '3x3', '2x5', '5x2', '3x4'];
const sizes = [0, 1280, 768, 512, 320];
const speeds = [1, 2, 4, 6, 8, 10, 12, 15, 20, 25];

function Choice({ id, label, value, options, change }) {
  return (
    <>
      <label className="title" htmlFor={id}>
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => change(event.target.value)}>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </>
  );
}

export const defaults = {
  method: 'uniform',
  count: 10,
  layout: '1x1',
  limit: 768,
  extension: 'png',
  fps: 4,
  stamp: true,
};

export function Settings({
  settings,
  setSettings,
  plan,
  page,
  setPage,
  onSave,
  onPreview,
  onCopy,
  busy,
}) {
  const { method, count, layout, limit, extension, fps, stamp } = settings;
  const set = (updates) => {
    setSettings({ ...settings, ...updates });
    setPage(0);
  };
  const gif = extension === 'gif';
  const [draft, setDraft] = useState(null);
  const formats = [
    ['png', t('PNG · без потерь')],
    ['jpg', t('JPEG · качество 94%')],
  ];
  if (layout === '1x1') formats.push(['gif', t('GIF · анимация')]);
  const multi = plan && !gif && plan.pages > 1;
  const active = plan && !plan.error;
  const canCopy = !gif && navigator.clipboard?.write && window.ClipboardItem;
  return (
    <aside>
      <fieldset id="settings" disabled={busy}>
        <h2>{t('Отбор кадров')}</h2>
        <Choice
          id="method"
          label={t('Способ отбора')}
          value={method}
          change={(method) => set({ method })}
          options={[
            ['uniform', t('Равномерно по отрезку')],
            ['scene', t('По смене сцен')],
          ]}
        />
        {method === 'scene' && (
          <small id="methodNote">
            {t('Если смен сцен мало, добавим кадры из длинных промежутков.')}
          </small>
        )}
        <label className="title" htmlFor="count">
          {t('Количество кадров')}
        </label>
        <div className="row">
          <input
            id="range"
            type="range"
            min="1"
            max="60"
            aria-label={t('Количество кадров')}
            value={count}
            onChange={(e) => set({ count: +e.target.value })}
          />
          <input
            id="count"
            type="number"
            min="1"
            max="60"
            value={draft ?? count}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value && e.target.validity.valid) set({ count: +e.target.value });
            }}
            onBlur={() => setDraft(null)}
          />
        </div>
        <hr />
        <h2>{t('Экспорт')}</h2>
        <Choice
          id="layout"
          value={layout}
          label={t('Размещение')}
          options={layouts.map((value) => [
            value,
            value === '1x1' ? t('Отдельные кадры') : t('Сетки') + ' ' + value.replace('x', ' × '),
          ])}
          change={(layout) => set({ layout, extension: gif && layout !== '1x1' ? 'png' : extension })}
        />
        <Choice
          id="size"
          label={t('Длинная сторона кадра')}
          value={limit}
          options={sizes.map((size) => [
            size,
            size ? t('До') + ' ' + size + ' ' + t('пикселей') : t('Исходный размер'),
          ])}
          change={(limit) => set({ limit: +limit })}
        />
        <Choice
          id="format"
          label={t('Формат файлов')}
          value={extension}
          options={formats}
          change={(extension) => set({ extension })}
        />
        {gif && (
          <div id="gifSettings">
            <Choice
              id="fps"
              label={t('Скорость анимации')}
              value={fps}
              options={speeds.map((speed) => [speed, speed + ' ' + t('кадр/с')])}
              change={(fps) => set({ fps: +fps })}
            />
            <small>{t('Зацикленная анимация с равными интервалами.')}</small>
          </div>
        )}
        <label className="row check">
          <input id="stamp" type="checkbox" checked={stamp} onChange={() => set({ stamp: !stamp })} />
          {t('Время под каждым кадром')}
        </label>
        {plan && (
          <div id="plan" className="muted">
            {plan.error || (
              <>
                {gif
                  ? t('Кадров —') +
                    ' ' +
                    plan.selected.length +
                    ' · ' +
                    (plan.selected.length / fps).toLocaleString(getLanguage(), {
                      maximumFractionDigits: 2,
                    }) +
                    ' ' +
                    t('с')
                  : t('Изображений —') + ' ' + plan.pages}
                {' · ' + plan.sheetWidth + ' × ' + plan.sheetHeight + ' ' + t('пикс.')}
                {!!(plan.selected.length % plan.capacity) &&
                  ' ' + t('В конце останутся пустые ячейки.')}
              </>
            )}
          </div>
        )}
        <button id="save" className="primary wide" disabled={!active} onClick={onSave}>
          {t('Сохранить')} {multi ? 'ZIP (' + plan.pages + ')' : extension.toUpperCase()}
        </button>
        {active && (
          <>
            {multi && (
              <select
                id="page"
                className="wide"
                aria-label={t('Номер изображения')}
                value={page}
                onChange={(e) => setPage(+e.target.value)}
              >
                {Array.from({ length: plan.pages }, (_, i) => (
                  <option key={i} value={i}>
                    {plan.capacity === 1 ? t('Кадр') : t('Сетка')} {i + 1} {t('из')} {plan.pages}
                  </option>
                ))}
              </select>
            )}
            <button id="show" className="wide" onClick={() => onPreview(page)}>
              {gif ? t('Посмотреть GIF') : t('Предпросмотр')}
            </button>
            {canCopy && (
              <>
                <button id="copy" className="wide" onClick={onCopy}>
                  {t('Скопировать в буфер')}
                </button>
                <small id="clipHint">
                  {t('В буфере обмена может сохраняться история изображений.')}
                </small>
              </>
            )}
          </>
        )}
      </fieldset>
    </aside>
  );
}
