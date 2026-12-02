import React, { lazy } from 'react';
import { Route, Routes, BrowserRouter } from 'react-router-dom';
import Layout from './Assets/Components/Layout/Layout.js';
import './App.css';

// Cada sección se descarga solo cuando la persona entra a ella
const Dashboard = lazy(() => import('./Assets/Components/Dashboard/Dashboard.js'));
const Placeholder = lazy(() => import('./Pages/Placeholder/Placeholder.js'));
const Reportes = lazy(() => import('./Pages/Reportes/Reportes.js'));
const Configuracion = lazy(() => import('./Pages/Configuracion/Configuracion.js'));
const Perfil = lazy(() => import('./Pages/Perfil/Perfil.js'));
const Sidebar = lazy(() => import('./Pages/Sidebar/Sidebar.js'));
const Topbar = lazy(() => import('./Assets/Components/Topbar/Topbar.js'));
const ExpedienteMedico = lazy(() => import('./Pages/ExpedienteMedico/ExpedienteMedico.js'));
const Usuarios = lazy(() => import('./Pages/Usuarios/Usuarios.js'));
const Pacientes = lazy(() => import('./Pages/Pacientes/Pacientes.js'));
const PlanesNutricionales = lazy(() => import('./Pages/PlanesNutricionales/PlanesNutricionales.js'));
const Alimentos = lazy(() => import('./Pages/Alimentos/Alimentos.js'));
const Consultas = lazy(() => import('./Pages/Consultas/Consultas.js'));
const Calendario = lazy(() => import('./Pages/Calendario/Calendario.js'));
const Finanzas = lazy(() => import('./Pages/Finanzas/Finanzas.js'));
const Solicitudes = lazy(() => import('./Pages/Solicitudes/Solicitudes.js'));

const routerBasename = process.env.REACT_APP_ROUTER_BASENAME || '/Nurtipolar';

function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pacientes" element={<Pacientes />} />
          <Route path="/planes-nutricionales" element={<PlanesNutricionales />} />
          <Route path="/alimentos" element={<Alimentos />} />
          <Route path="/consultas" element={<Consultas />} />
          <Route path="/calendario" element={<Calendario />} />
          <Route path="/finanzas" element={<Finanzas />} />
          <Route path="/solicitudes" element={<Solicitudes />} />
          <Route path="/reportes" element={<Reportes />} />
          <Route path="/usuarios" element={<Usuarios />} />
          <Route path="/configuracion" element={<Configuracion />} />
          <Route path="/expediente-medico" element={<ExpedienteMedico />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/placeholder" element={<Placeholder />} />
          <Route path="/sidebar" element={<Sidebar />} />
          <Route path="/topbar" element={<Topbar />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
