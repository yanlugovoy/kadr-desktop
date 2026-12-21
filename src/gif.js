import { t } from './locale';
('use strict');

// GIF89a. Локальные палитры строятся отдельно для каждого изображения.
export const GifWriter = (() => {
  const word = (number) => [number & 255, number >>> 8];
  const ascii = (text) => new TextEncoder().encode(text);

  function colorKey(data, i) {
    return ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
  }

  // Группируем похожие цвета, затем делим наиболее разнообразные группы
  // по взвешенной медиане, пока в палитре есть место.
  function describe(colors) {
    let weight = 0;
    const low = [255, 255, 255];
    const high = [0, 0, 0];
    for (const color of colors) {
      weight += color.count;
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], color.rgb[i]);
        high[i] = Math.max(high[i], color.rgb[i]);
      }
    }
    const spans = high.map((value, i) => value - low[i]);
    const widest = Math.max(...spans);
    return { colors, weight, axis: spans.indexOf(widest), score: widest * Math.sqrt(weight) };
  }

  function quantize(data) {
    const bins = new Array(32768);
    const colors = [];
    for (let i = 0; i < data.length; i += 4) {
      const key = colorKey(data, i);
      if (!bins[key]) {
        bins[key] = { key, count: 0, rgb: [0, 0, 0] };
        colors.push(bins[key]);
      }
      const color = bins[key];
      color.count++;
      for (let c = 0; c < 3; c++) color.rgb[c] += data[i + c];
    }
    for (const color of colors) color.rgb = color.rgb.map((sum) => sum / color.count);

    const boxes = [describe(colors)];
    while (boxes.length < 256) {
      const box = boxes.reduce((best, item) => (item.score > best.score ? item : best));
      if (!box.score) break;
      const { colors: group, axis, weight } = box;
      group.sort((a, b) => a.rgb[axis] - b.rgb[axis]);
      let split = 1;
      let sum = group[0].count;
      while (sum < weight / 2 && split < group.length - 1) sum += group[split++].count;
      boxes[boxes.indexOf(box)] = describe(group.slice(0, split));
      boxes.push(describe(group.slice(split)));
    }

    const palette = new Uint8Array(768);
    const mapping = new Uint8Array(32768);
    boxes.forEach((box, index) => {
      const sums = [0, 0, 0];
      for (const color of box.colors) {
        mapping[color.key] = index;
        for (let c = 0; c < 3; c++) sums[c] += color.rgb[c] * color.count;
      }
      palette.set(
        sums.map((sum) => Math.round(sum / box.weight)),
        index * 3,
      );
    });

    const indices = new Uint8Array(data.length / 4);
    for (let i = 0; i < indices.length; i++) indices[i] = mapping[colorKey(data, i * 4)];
    return { palette, indices };
  }

  // Словарь LZW растёт от 9 до 12 бит. Байты разбиваются на блоки по 255.
  function compress(indices) {
    const bytes = new Uint8Array(Math.ceil(indices.length * 1.6) + 32);
    const dictionary = new Map();
    const clear = 256;
    const end = 257;
    let size = 9;
    let next = 258;
    let buffer = 0;
    let bits = 0;
    let offset = 0;
    let block = 0;

    function addByte(byte) {
      if (block === 0 || bytes[block] === 255) block = ++offset;
      bytes[block]++;
      bytes[++offset] = byte;
    }

    function emit(code) {
      buffer |= code << bits;
      bits += size;
      while (bits >= 8) {
        addByte(buffer & 255);
        buffer >>>= 8;
        bits -= 8;
      }
      if (next === 1 << size && size < 12) size++;
    }

    bytes[0] = 8;
    emit(clear);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const key = (prefix << 8) | indices[i];
      const match = dictionary.get(key);
      if (match !== undefined) {
        prefix = match;
        continue;
      }
      emit(prefix);
      if (next < 4096) {
        dictionary.set(key, next++);
      } else {
        emit(clear);
        dictionary.clear();
        size = 9;
        next = 258;
      }
      prefix = indices[i];
    }
    emit(prefix);
    emit(end);
    if (bits) addByte(buffer);
    bytes[++offset] = 0;
    return bytes.slice(0, offset + 1);
  }

  function create(width, height, fps) {
    const bounds = [...word(width), ...word(height)];
    const chunks = [
      ascii('GIF89a'),
      new Uint8Array([...bounds, 0x70, 0, 0]),
      new Uint8Array([0x21, 0xff, 11]),
      ascii('NETSCAPE2.0'),
      new Uint8Array([3, 1, 0, 0, 0]),
    ];
    let count = 0;
    let elapsed = 0;

    function append(rgba) {
      if (rgba.length !== width * height * 4) throw new Error(t('Неверный размер кадра GIF.'));
      const { palette, indices } = quantize(rgba);
      // В GIF время измеряется сотыми секунды. Не накапливаем ошибку округления.
      const until = Math.round((++count * 100) / fps);
      const delay = until - elapsed;
      elapsed = until;
      chunks.push(
        new Uint8Array([0x21, 0xf9, 4, 4, ...word(delay), 0, 0]),
        new Uint8Array([0x2c, 0, 0, 0, 0, ...bounds, 0x87]),
        palette,
        compress(indices),
      );
    }

    function finish() {
      return new Blob([...chunks, new Uint8Array([0x3b])], { type: 'image/gif' });
    }
    return { append, finish };
  }

  return { create };
})();
