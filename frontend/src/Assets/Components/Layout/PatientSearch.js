import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch, FiUser } from 'react-icons/fi';
import { getDoctorPatients } from '../Login/authStore.js';

const normalize = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

// Buscador de pacientes de la barra superior (panel del nutriólogo).
// Sugiere coincidencias mientras se escribe y, al elegir una o pulsar Enter,
// abre Pacientes con la búsqueda ya aplicada.
function PatientSearch() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  function loadPatients() {
    if (patients !== null) return;
    getDoctorPatients()
      .then((loaded) => setPatients(loaded))
      .catch((error) => {
        setPatients([]);
        setLoadError(error.message || 'No se pudieron cargar los pacientes.');
      });
  }

  const matches = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle || !patients) return [];
    return patients
      .filter((patient) => [patient.name, patient.email, patient.folio, patient.reason]
        .some((field) => normalize(field).includes(needle)))
      .slice(0, 6);
  }, [patients, query]);

  function openPatients(term) {
    setIsOpen(false);
    navigate(`/pacientes?q=${encodeURIComponent(term.trim())}`);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (query.trim()) openPatients(query);
  }

  const hasQuery = query.trim().length > 0;

  return (
    <form className="patient-search" role="search" onSubmit={handleSubmit} ref={containerRef}>
      <FiSearch aria-hidden="true" />
      <input
        aria-label="Buscar paciente"
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          loadPatients();
          setIsOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false);
        }}
        placeholder="Buscar pacientes..."
        type="search"
        value={query}
      />
      {isOpen && hasQuery && (
        <ul className="patient-search-results" role="listbox" aria-label="Pacientes encontrados">
          {patients === null && !loadError && <li className="patient-search-note">Buscando…</li>}
          {loadError && <li className="patient-search-note">{loadError}</li>}
          {patients !== null && !loadError && matches.length === 0 && (
            <li className="patient-search-note">Ningún paciente coincide con “{query.trim()}”.</li>
          )}
          {matches.map((patient) => (
            <li key={patient.id} role="option" aria-selected="false">
              <button type="button" onClick={() => { setQuery(patient.name); openPatients(patient.name); }}>
                <FiUser aria-hidden="true" />
                <span><strong>{patient.name}</strong><small>{patient.email}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export default PatientSearch;
