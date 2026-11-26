import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiFileText, FiHeart, FiLayers, FiUsers } from 'react-icons/fi';
import './Placeholder.css';

const modules = [
  {
    icon: FiUsers,
    title: 'Administración de cuentas',
    description: 'Crea cuentas, organiza roles y administra el acceso al sistema.',
    to: '/usuarios',
    action: 'Administrar cuentas',
  },
  {
    icon: FiHeart,
    title: 'Expedientes médicos',
    description: 'Consulta los expedientes y revisa la asignación del nutriólogo tratante.',
    to: '/expediente-medico',
    action: 'Abrir expedientes',
  },
  {
    icon: FiFileText,
    title: 'Reportes',
    description: 'Revisa un resumen general de cuentas y expedientes registrados.',
    to: '/reportes',
    action: 'Ver reportes',
  },
];

function Placeholder() {
  return (
    <div className="workspace-page">
      <header className="workspace-hero">
        <div className="workspace-hero-icon"><FiLayers aria-hidden="true" /></div>
        <div>
          <p className="workspace-eyebrow">CENTRO DE OPERACIONES</p>
          <h2>Tu espacio de trabajo</h2>
          <p>Accede rápidamente a las herramientas disponibles para administrar Polar.</p>
        </div>
        <span className="workspace-status"><span /> Sistema activo</span>
      </header>

      <section className="workspace-modules" aria-label="Módulos disponibles">
        {modules.map(({ icon: Icon, title, description, to, action }) => (
          <article className="workspace-module" key={title}>
            <div className="workspace-module-icon"><Icon aria-hidden="true" /></div>
            <h3>{title}</h3>
            <p>{description}</p>
            <Link to={to}>{action}<FiArrowUpRight aria-hidden="true" /></Link>
          </article>
        ))}
      </section>
    </div>
  );
}

export default Placeholder;
