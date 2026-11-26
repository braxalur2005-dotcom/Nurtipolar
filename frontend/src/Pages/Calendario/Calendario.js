import { useEffect, useMemo, useState } from 'react';
import { FiCalendar, FiChevronLeft, FiChevronRight, FiClock, FiUser } from 'react-icons/fi';
import { useOutletContext } from 'react-router-dom';
import { getConsultas } from '../../Assets/Components/Login/clinicalApi.js';
import { formatTime } from '../Consultas/consultaUtils.js';
import './Calendario.css';

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Las consultas llegan con la fecha como AAAA-MM-DD
function parseDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return { day, month: month - 1, year };
}

function Calendario() {
  const { user } = useOutletContext();
  const isPatient = user?.role === 'usuario';
  const [consultas, setConsultas] = useState([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;
    const load = () => getConsultas()
      .then((items) => {
        if (isMounted) {
          setConsultas(items.filter((item) => item.status !== 'Cancelada'));
          setLoadError('');
        }
      })
      .catch((error) => {
        if (isMounted) setLoadError(error.message || 'No se pudo cargar el calendario.');
      });
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
    };
  }, []);
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const appointmentsByDay = useMemo(() => {
    const map = new Map();
    consultas.forEach((consulta) => {
      const { day, month, year } = parseDate(consulta.date);
      if (month !== cursor.month || year !== cursor.year) return;
      map.set(day, [...(map.get(day) || []), consulta]);
    });
    return map;
  }, [cursor, consultas]);

  const firstWeekday = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const selectedAppointments = appointmentsByDay.get(selectedDay) || [];
  const isCurrentMonth = cursor.month === today.getMonth() && cursor.year === today.getFullYear();

  function changeMonth(offset) {
    const next = new Date(cursor.year, cursor.month + offset, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    setSelectedDay(1);
  }

  return (
    <div className="calendar-page">
      <header className="calendar-header">
        <div>
          <p className="calendar-eyebrow">AGENDA</p>
          <h2>{isPatient ? 'Mi calendario' : 'Calendario'}</h2>
          <p>{isPatient ? 'Tus consultas solicitadas y programadas, por día.' : 'Consulta las citas programadas por día.'}</p>
        </div>
        <div className="calendar-month-nav">
          <button type="button" aria-label="Mes anterior" onClick={() => changeMonth(-1)}>
            <FiChevronLeft aria-hidden="true" />
          </button>
          <strong>{MONTHS[cursor.month]} {cursor.year}</strong>
          <button type="button" aria-label="Mes siguiente" onClick={() => changeMonth(1)}>
            <FiChevronRight aria-hidden="true" />
          </button>
        </div>
      </header>

      {loadError && <p className="calendar-empty" role="alert">{loadError}</p>}

      <div className="calendar-layout">
        <section className="calendar-card" aria-label="Calendario mensual">
          <div className="calendar-grid calendar-weekdays">
            {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="calendar-grid">
            {cells.map((day, index) => {
              if (day === null) return <span className="calendar-cell is-empty" key={`empty-${index}`} />;
              const count = (appointmentsByDay.get(day) || []).length;
              const isToday = isCurrentMonth && day === today.getDate();
              return (
                <button
                  aria-label={`${day} de ${MONTHS[cursor.month]}${count ? `, ${count} cita${count > 1 ? 's' : ''}` : ''}`}
                  aria-pressed={day === selectedDay}
                  className={`calendar-cell${day === selectedDay ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  type="button"
                >
                  <span>{day}</span>
                  {count > 0 && <i className="calendar-dot" aria-hidden="true">{count}</i>}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="calendar-agenda" aria-label="Citas del día seleccionado">
          <h3><FiCalendar aria-hidden="true" /> {selectedDay} de {MONTHS[cursor.month]}</h3>
          {selectedAppointments.length === 0 ? (
            <p className="calendar-empty">No hay citas para este día.</p>
          ) : (
            <ul>
              {selectedAppointments.map((consulta) => (
                <li key={consulta.id}>
                  <span className="calendar-time"><FiClock aria-hidden="true" /> {formatTime(consulta.time)}</span>
                  <strong>{consulta.type}</strong>
                  <span className="calendar-meta"><FiUser aria-hidden="true" /> {isPatient ? (consulta.doctor?.name || 'Nutriólogo por asignar') : `${consulta.patient?.name} · ${consulta.doctor?.name || 'Sin nutriólogo'}`}</span>
                  <span className={`calendar-status status-${consulta.status.toLowerCase()}`}>{consulta.status}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

export default Calendario;
