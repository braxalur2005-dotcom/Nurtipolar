import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  FiBarChart2,
  FiHome,
  FiLogOut,
  FiSettings,
  FiUsers,
} from 'react-icons/fi';
import '../Sidebar/Sidebar.css';

function AppleIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" />
      <path d="M10 2c1 .5 2 2 2 5" />
    </svg>
  );
}

function PlanIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
      <line x1="16" x2="16" y1="2" y2="6" />
      <line x1="8" x2="8" y1="2" y2="6" />
      <line x1="3" x2="21" y1="10" y2="10" />
      <path d="m9 16 2 2 4-4" />
    </svg>
  );
}

function ConsultIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M12 11v6" />
      <path d="M9 14h6" />
    </svg>
  );
}

export function Sidebar({ onLogout }) {
  return (
    <aside className="sidebar standalone-sidebar">
      <nav className="nav">
        <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
          <FiHome aria-hidden="true" /><span>Dashboard</span>
        </NavLink>
        <NavLink to="/pacientes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FiUsers aria-hidden="true" /><span>Pacientes</span>
        </NavLink>
        <NavLink to="/planes-nutricionales" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <PlanIcon aria-hidden="true" /><span>Planes Nutricionales</span>
        </NavLink>
        <NavLink to="/alimentos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <AppleIcon aria-hidden="true" /><span>Alimentos</span>
        </NavLink>
        <NavLink to="/consultas" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <ConsultIcon aria-hidden="true" /><span>Consultas</span>
        </NavLink>
        <NavLink to="/reportes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FiBarChart2 aria-hidden="true" /><span>Reportes</span>
        </NavLink>
        <NavLink to="/usuarios" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FiUsers aria-hidden="true" /><span>Usuarios</span>
        </NavLink>
        <NavLink to="/configuracion" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FiSettings aria-hidden="true" /><span>Configuración</span>
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        <button
          className="nav-link sidebar-logout"
          type="button"
          onClick={onLogout}
        >
          <FiLogOut aria-hidden="true" /><span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
