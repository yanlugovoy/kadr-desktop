import { t } from './locale';
// Отбор. Все позиции, включая выборку для поиска сцен, отсчитываются от начала файла.
export function uniformTimes(start, end, count) {
  const step = (end - start) / count;
  return Array.from({ length: count }, (_, i) => Math.floor(start + (i + 0.5) * step));
}

function pixelDifference(previous, current) {
  let difference = 0;
  for (let i = 0; i < current.length; i += 4) {
    difference +=
      Math.abs(current[i] - previous[i]) +
      Math.abs(current[i + 1] - previous[i + 1]) +
      Math.abs(current[i + 2] - previous[i + 2]);
  }
  return difference / (current.length * 0.75);
}

function sceneTimes(start, end, count, scores) {
  const step = (end - start) / scores.length;
  const median = [...scores].sort((a, b) => a - b)[Math.floor(scores.length / 2)];
  const threshold = Math.max(17, median * 2.3);
  const minGap = Math.max(1, step * 0.7, (end - start) / (count * 3));
  const candidates = scores
    .map((score, index) => ({ score, time: Math.round(start + index * step) }))
    .sort((a, b) => b.score - a.score);

  const cuts = [start, end];
  for (const { time, score } of candidates) {
    if (score < threshold || cuts.length >= count + 1) break;
    if (cuts.every((cut) => Math.abs(cut - time) >= minGap)) cuts.push(time);
  }
  cuts.sort((a, b) => a - b);

  // По одному кадру на сцену. Оставшиеся места распределяем по длинным сценам.
  const counts = cuts.slice(1).map(() => 1);
  for (let used = counts.length; used < count; used++) {
    const spacing = counts.map((amount, i) => (cuts[i + 1] - cuts[i]) / amount);
    counts[spacing.indexOf(Math.max(...spacing))]++;
  }
  return counts.flatMap((amount, i) => uniformTimes(cuts[i], cuts[i + 1], amount));
}

export async function detectScenes(start, end, count, { decoder, seekFrame, progress }) {
  const sampleCount = Math.min(360, Math.max(count * 4, Math.ceil((end - start) * 0.003)));
  const sampleCanvas = createCanvas(48, 27);
  const context = sampleCanvas.getContext('2d', { willReadFrequently: true });
  const scores = [];
  let previous;
  try {
    for (const time of uniformTimes(start, end, sampleCount)) {
      const frame = await seekFrame(time, 96);
      context.drawImage(frame, 0, 0, 48, 27);
      const pixels = context.getImageData(0, 0, 48, 27).data;
      scores.push(previous ? pixelDifference(previous, pixels) : 0);
      previous = pixels;
      progress(
        t('Поиск сцен ·') + ' ' + scores.length + ' / ' + sampleCount,
        (0.8 * scores.length) / sampleCount,
      );
    }
    return sceneTimes(start, end, count, scores);
  } finally {
    sampleCanvas.width = 0;
  }
}

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function frameSize(decoder, limit) {
  const { videoWidth, videoHeight } = decoder;
  const scale = limit ? Math.min(1, limit / Math.max(videoWidth, videoHeight)) : 1;
  return [videoWidth, videoHeight].map((side) => Math.max(1, Math.round(side * scale)));
}
