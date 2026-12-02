import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCalendar, FiCheckCircle, FiClipboard, FiFileText, FiLock, FiMail, FiUser } from 'react-icons/fi';
import { authenticateUser, registerUser } from './authStore.js';
import loginIcon from '../../Picture/nutripolar-sidebar.webp';
import otterImage from '../../Picture/nutripolar-complementary-transparent.png';
import './Login.css';

function Login({ onClose, onLogin }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Tras registrarse se muestra el agradecimiento: la cuenta queda como solicitud pendiente
  const [requestSent, setRequestSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (isRegistering && password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    if (isRegistering && !name.trim()) {
      setError('Escribe tu nombre para crear la cuenta.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = isRegistering
        ? await registerUser({ name, email, password })
        : await authenticateUser({ email, password });
      if (user && user.pending) {
        setRequestSent(true);
        return;
      }
      onLogin(user);
    } catch (submitError) {
      setError(submitError.message || 'No se pudo completar la solicitud.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function toggleMode() {
    setIsRegistering((registering) => !registering);
    setError('');
  }

  function backToLogin() {
    setRequestSent(false);
    setIsRegistering(false);
    setName('');
    setPassword('');
    setConfirmPassword('');
    setError('');
  }

  return createPortal(
    <div className="login-overlay">
      <section
        className="login-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        aria-describedby="login-subtitle"
      >
        <aside className="login-aside" aria-hidden="true">
          <div className="login-aside-art">
            <span className="login-aside-ring" />
            <img src={otterImage} alt="" width="1152" height="768" loading="lazy" decoding="async" />
          </div>
          <h2>Nutrición que te acompaña</h2>
          <ul>
            <li><FiFileText /> Expediente médico digital</li>
            <li><FiClipboard /> Planes nutricionales a tu medida</li>
            <li><FiCalendar /> Citas con tu nutriólogo</li>
          </ul>
        </aside>
        <div className="login-main">
        <button className="close-button" type="button" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <div className="brand-mark" aria-hidden="true">
          <img src={loginIcon} alt="" />
        </div>
        {requestSent ? (
          <div className="request-sent" role="status">
            <span className="request-sent-icon" aria-hidden="true"><FiCheckCircle /></span>
            <h1 id="login-title">¡Gracias por escogernos!</h1>
            <p className="request-sent-subtitle" id="login-subtitle">
              Se envió tu solicitud al administrador. Se te enviará un correo con más información.
            </p>
            <button className="button-submit" type="button" onClick={backToLogin}>Entendido</button>
          </div>
        ) : (
          <>
        <h1 id="login-title">{isRegistering ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
        <p className="subtitle" id="login-subtitle">
          {isRegistering
            ? 'Regístrate para crear tu cuenta de Polar.'
            : 'Ingresa tus datos para continuar en Polar.'}
        </p>

        <form className="form" onSubmit={handleSubmit}>
          {isRegistering && (
            <>
              <div className="flex-column">
                <label htmlFor="login-name">Nombre</label>
              </div>
              <div className="inputForm">
                <FiUser aria-hidden="true" />
                <input
                  id="login-name"
                  className="input"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Tu nombre"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  required
                />
              </div>
            </>
          )}
          <div className="flex-column">
            <label htmlFor="login-email">Correo electrónico</label>
          </div>
          <div className="inputForm">
            <FiMail aria-hidden="true" />
            <input
              id="login-email"
              className="input"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nombre@correo.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="flex-column">
            <label htmlFor="login-password">Contraseña</label>
          </div>
          <div className="inputForm password-field">
            <FiLock aria-hidden="true" />
            <input
              id="login-password"
              className="input"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={isRegistering ? 8 : undefined}
              maxLength={isRegistering ? 128 : undefined}
              required
            />
            <button
              className="password-toggle"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>

          {isRegistering && (
            <>
              <div className="flex-column">
                <label htmlFor="login-confirm-password">Confirmar contraseña</label>
              </div>
              <div className="inputForm">
                <FiLock aria-hidden="true" />
                <input
                  id="login-confirm-password"
                  className="input"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repite tu contraseña"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  maxLength={128}
                  required
                />
              </div>
            </>
          )}

          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="button-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? 'Procesando...'
              : isRegistering ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
        </form>
        <p className="login-switch">
          {isRegistering ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?'}
          {' '}
          <button type="button" onClick={toggleMode}>
            {isRegistering ? 'Inicia sesión' : 'Regístrate'}
          </button>
        </p>
          </>
        )}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default Login;
