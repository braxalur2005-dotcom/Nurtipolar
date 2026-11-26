import React from 'react';
import { FiClock } from 'react-icons/fi';

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = ['00', '15', '30', '45'];

// Selector de hora: hora (1-12), minutos y mañana/tarde. Entrega y recibe "HH:mm" en 24 h.
export default function TimePicker({ value, onChange, label = 'Hora' }) {
  const [rawHours, rawMinutes] = (value || '10:00').split(':').map(Number);
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hour12 = rawHours % 12 || 12;
  const minutes = String(rawMinutes).padStart(2, '0');
  const safeMinutes = MINUTES.includes(minutes) ? minutes : '00';

  const emit = (nextHour12, nextMinutes, nextPeriod) => {
    let hours = nextHour12 % 12;
    if (nextPeriod === 'PM') hours += 12;
    onChange(`${String(hours).padStart(2, '0')}:${nextMinutes}`);
  };

  return (
    <fieldset className="time-picker">
      <legend>{label}</legend>
      <FiClock aria-hidden="true" />
      <select aria-label={`${label}: hora`} value={hour12} onChange={(e) => emit(Number(e.target.value), safeMinutes, period)}>
        {HOURS.map((hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}</option>)}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label={`${label}: minutos`} value={safeMinutes} onChange={(e) => emit(hour12, e.target.value, period)}>
        {MINUTES.map((minute) => <option key={minute} value={minute}>{minute}</option>)}
      </select>
      <div className="time-picker-period" role="group" aria-label={`${label}: mañana o tarde`}>
        <button type="button" className={period === 'AM' ? 'is-active' : ''} aria-pressed={period === 'AM'} onClick={() => emit(hour12, safeMinutes, 'AM')}>
          AM · Mañana
        </button>
        <button type="button" className={period === 'PM' ? 'is-active' : ''} aria-pressed={period === 'PM'} onClick={() => emit(hour12, safeMinutes, 'PM')}>
          PM · Tarde
        </button>
      </div>
    </fieldset>
  );
}
