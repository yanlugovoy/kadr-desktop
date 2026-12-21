import { t } from './locale';
import { pad, clamp, formatTime } from './time';
import { createCanvas, frameSize } from './sampling';
import { GifWriter } from './gif';
import { ZipWriter } from './zip';

function exportName(options, page) {
  const prefix = options.capacity === 1 ? 'frame_' : 'grid_';
  return prefix + pad(page + 1, 3) + '.' + options.extension;
}

async function composePage(options, page, forcePng = false) {
  const { decoder, seekFrame, progress, signal } = options;
  const { width, height, font, caption, capacity, selected, columns, sheetWidth, sheetHeight } =
    options;
  const canvas = createCanvas(sheetWidth, sheetHeight);
  try {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error(t('Не хватает памяти. Выбери меньший размер.'));
    context.fillStyle = '#141416';
    context.fillRect(0, 0, sheetWidth, sheetHeight);
    context.fillStyle = '#fff';
    context.imageSmoothingQuality = 'high';
    context.font = font + 'px monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    for (let cell = 0; cell < capacity; cell++) {
      const index = page * capacity + cell;
      if (index >= selected.length) break;
      const frame = selected[index];
      const left = (cell % columns) * width;
      const top = Math.floor(cell / columns) * (height + caption);
      const source = await seekFrame(frame.time, options.limit);
      context.drawImage(source, left, top, width, height);
      if (caption) {
        const text = pad(index + 1) + '   ' + formatTime(frame.time, true);
        context.fillText(text, left + width / 2, top + height + caption / 2, Math.max(1, width - 4));
      }
      progress(
        t('Изображение') + ' ' + (page + 1) + ' ' + t('из') + ' ' + options.pages,
        (index + 1) / selected.length,
      );
    }

    if (options.extension === 'gif') {
      return context.getImageData(0, 0, sheetWidth, sheetHeight).data;
    }
    const mime = forcePng || options.extension === 'png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.94));
    signal.throwIfAborted();
    if (!blob) throw new Error(t('Не удалось создать изображение. Уменьши размер кадра.'));
    return blob;
  } finally {
    canvas.width = 0;
  }
}

export function download(blob, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

async function renderGif(options) {
  const { sheetWidth, sheetHeight, pages } = options;
  const writer = GifWriter.create(sheetWidth, sheetHeight, options.fps);
  for (let index = 0; index < pages; index++) {
    const pixels = await composePage(options, index);
    options.signal.throwIfAborted();
    writer.append(pixels);
    options.progress(t('Сборка GIF ·') + ' ' + (index + 1) + ' / ' + pages, (index + 1) / pages);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  options.signal.throwIfAborted();
  return writer.finish();
}

export function planExport(movie, frames, settings) {
  const selected = frames.filter((frame) => frame.selected);
  const [columns, rows] = settings.layout.split('x').map(Number);
  const [width, height] = frameSize(movie.decoder, settings.limit);
  const capacity = columns * rows;
  const font = clamp(Math.round(width * 0.04), 11, 44);
  const caption = settings.stamp ? Math.ceil(font * 1.65) : 0;
  const sheetWidth = width * columns,
    sheetHeight = (height + caption) * rows;
  const gif = settings.extension === 'gif';
  const pixels = sheetWidth * sheetHeight;
  let error = '';
  if (!selected.length) error = t('Выбери хотя бы один кадр.');
  else if (gif && selected.length < 2) error = t('Для GIF нужны хотя бы два кадра.');
  else if (
    sheetWidth > 16000 ||
    sheetHeight > 16000 ||
    pixels > 32000000 ||
    (gif && (pixels > 9000000 || pixels * selected.length > 96000000))
  )
    error = t('Уменьши размер или количество кадров.');
  return {
    ...settings,
    selected,
    columns,
    width,
    height,
    sheetWidth,
    sheetHeight,
    capacity,
    font,
    caption,
    pages: Math.ceil(selected.length / capacity),
    gif,
    error,
  };
}

export async function renderFile(options, page) {
  if (options.gif) return { blob: await renderGif(options), name: 'kadr.gif' };
  return { blob: await composePage(options, page), name: exportName(options, page) };
}

export async function saveAll(options) {
  if (options.gif || options.pages === 1) {
    const { blob, name } = await renderFile(options, 0);
    download(blob, name);
    return;
  }
  const files = [];
  let total = 0;
  for (let page = 0; page < options.pages; page++) {
    const file = await renderFile(options, page);
    total += file.blob.size;
    if (total > 384 * 1024 * 1024)
      throw Error(t('Архив превышает 384 МБ. Уменьши размер или выбери JPEG.'));
    files.push(file);
  }
  options.progress(t('Сборка архива…'), 1);
  download(await ZipWriter.create(files, options.signal), 'kadr.zip');
}

export async function copyPage(options, page) {
  const pending = composePage(options, page, true);
  const write = async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': pending })]);
  const [image, copy] = await Promise.allSettled([pending, write()]);
  options.signal.throwIfAborted();
  if (image.status === 'rejected') throw image.reason;
  if (copy.status === 'rejected') throw Error(t('Копирование недоступно. Сохрани файл на диск.'));
}
