import labels from './translations.json';
let language = window.kadrLanguage || navigator.language.toLowerCase().split('-')[0];
if (!['en', 'ru', 'es'].includes(language)) language = 'en';
export function changeLanguage(value) {
  language = value;
  document.documentElement.lang = value;
}
changeLanguage(language);
export function getLanguage() {
  return language;
}
export function t(text) {
  if (language === 'ru') return text;
  return labels[text]?.[language === 'es' ? 1 : 0] ?? text;
}
