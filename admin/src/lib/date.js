// -----------------------------------------------------------------------------
// src/lib/date.js
// Formatters date/heure FR, sans dépendance externe (Intl natif).
// -----------------------------------------------------------------------------

const DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const DATETIME_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(input) {
  if (!input) return '';
  const d = typeof input === 'string' ? new Date(input) : input;
  return DATE_FORMATTER.format(d);
}

export function formatDateTime(input) {
  if (!input) return '';
  const d = typeof input === 'string' ? new Date(input) : input;
  return DATETIME_FORMATTER.format(d).replace(',', ' à');
}

// Date relative : "il y a 5 min", "il y a 2 h", "il y a 3 j", sinon date absolue.
export function formatRelative(input) {
  if (!input) return '';
  const d = typeof input === 'string' ? new Date(input) : input;
  const diffMs = Date.now() - d.getTime();
  const abs = Math.abs(diffMs);
  const sec = Math.floor(abs / 1000);
  const min = Math.floor(sec / 60);
  const hour = Math.floor(min / 60);
  const day = Math.floor(hour / 24);

  const future = diffMs < 0;
  const prefix = future ? 'dans' : 'il y a';

  if (sec < 60) return 'à l\'instant';
  if (min < 60) return `${prefix} ${min} min`;
  if (hour < 24) return `${prefix} ${hour} h`;
  if (day < 7) return `${prefix} ${day} j`;
  return formatDate(d);
}
