import React from 'react';
import { FiLogIn } from 'react-icons/fi';
import './GuestLoginPrompt.css';

// Aviso para el invitado en secciones que necesitan cuenta (Planes, Alimentos...).
export default function GuestLoginPrompt({ eyebrow, title, text, onRequireLogin }) {
  return (
    <div className="guest-prompt-page">
      <section className="guest-prompt-card" aria-label={title}>
        <span className="guest-prompt-icon" aria-hidden="true"><FiLogIn /></span>
        <p className="guest-prompt-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{text}</p>
        <button className="guest-prompt-button" type="button" onClick={onRequireLogin}>
          <FiLogIn aria-hidden="true" /> Iniciar sesión
        </button>
      </section>
    </div>
  );
}
