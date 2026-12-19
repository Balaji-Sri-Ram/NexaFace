/**
 * Server-side date & time utilities anchored to the configured organization timezone.
 */

function getOrgDateParts(date = new Date(), timeZone = 'Asia/Kolkata') {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }

  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  const minute = Number(parts.minute);
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;

  return {
    dateStr,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
    weekday: parts.weekday,
  };
}

function parseHHMM(hhmm) {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

module.exports = {
  getOrgDateParts,
  parseHHMM,
};
