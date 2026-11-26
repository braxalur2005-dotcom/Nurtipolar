import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiCheck } from 'react-icons/fi';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../Login/clinicalApi.js';

const POLL_MS = 30000;

function timeAgo(isoDate) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (seconds < 60) return 'hace un momento';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

// Campanita de notificaciones: muestra lo que otros roles hacen y te involucra
// (solicitudes de consulta, confirmaciones, asignaciones, cambios de cuenta...).
function NotificationBell({ isSignedIn }) {
  const containerRef = useRef(null);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await getNotifications();
      setItems(result.notifications || []);
      setUnread(result.unread || 0);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    if (!isSignedIn) {
      setItems([]);
      setUnread(0);
      setIsOpen(false);
      return undefined;
    }
    load();
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [isSignedIn, load]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) setIsOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  async function openItem(item) {
    setIsOpen(false);
    if (item.read) return;
    setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)));
    setUnread((count) => Math.max(0, count - 1));
    try {
      await markNotificationRead(item.id);
    } catch {
      load();
    }
  }

  async function markAllRead() {
    setItems((current) => current.map((entry) => ({ ...entry, read: true })));
    setUnread(0);
    try {
      await markAllNotificationsRead();
    } catch {
      load();
    }
  }

  const label = !isSignedIn
    ? 'Notificaciones: inicia sesión para verlas'
    : unread > 0
      ? `Notificaciones: ${unread} sin leer`
      : 'Notificaciones: no hay novedades';

  return (
    <div className="notification-wrapper" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={label}
        className={`notification-button${unread > 0 ? ' has-unread' : ''}`}
        disabled={!isSignedIn}
        onClick={() => setIsOpen((open) => !open)}
        title={label}
        type="button"
      >
        <FiBell aria-hidden="true" />
        {unread > 0 && <span className="notification-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {isOpen && (
        <section className="notification-panel" aria-label="Notificaciones">
          <header>
            <strong>Notificaciones</strong>
            <button type="button" onClick={markAllRead} disabled={unread === 0}>
              <FiCheck aria-hidden="true" /> Marcar todas como leídas
            </button>
          </header>
          {items.length === 0 ? (
            <p className="notification-empty">
              {loadError ? 'No se pudieron cargar las notificaciones.' : 'No tienes notificaciones por ahora.'}
            </p>
          ) : (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    className={item.read ? '' : 'is-unread'}
                    onClick={() => openItem(item)}
                    to={item.link || '/'}
                  >
                    <span className="notification-dot" aria-hidden="true" />
                    <span className="notification-text">
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>
                      <small>{timeAgo(item.createdAt)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export default NotificationBell;
