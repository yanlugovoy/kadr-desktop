'use strict';

// Все границы хранятся в целых миллисекундах исходного видео.
// Интервал включает начало и исключает конец.

const pad = (value, digits = 2) => String(value).padStart(digits, '0');
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function formatTime(ms, precise = false) {
  const total = Math.round(ms);
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor(total / 60000) % 60;
  const seconds = Math.floor(total / 1000) % 60;
  const fraction = total % 1000;

  const prefix = hours ? pad(hours) + ':' : '';
  const suffix = fraction || precise ? '.' + pad(fraction, 3) : '';
  return prefix + pad(minutes) + ':' + pad(seconds) + suffix;
}

// Принимаем секунды, ММ:СС и ЧЧ:ММ:СС с необязательной дробной частью.
function parseTime(value) {
  const text = value.trim().replace(',', '.');
  if (!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(text)) return null;

  const parts = text.split(':').map(Number);
  if (parts.slice(1).some((part) => part >= 60)) return null;

  const seconds = parts.reduce((sum, part) => sum * 60 + part, 0);
  const ms = Math.round(seconds * 1000);
  return Number.isSafeInteger(ms) ? ms : null;
}

export { pad, clamp, formatTime, parseTime };
