import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiChevronDown,
  FiLock,
  FiSearch,
  FiShield,
  FiTrash2,
  FiUnlock,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';
import {
  createUser,
  getUsers,
  deleteUser,
  unlockUserLogin,
  updateUserRole,
  updateUserStatus,
} from '../../Assets/Components/Login/authStore.js';
import './Usuarios.css';

const roles = [
  { value: 'administrador', label: 'Administrador' },
  { value: 'medico', label: 'Nutriólogo' },
  { value: 'usuario', label: 'Usuario común' },
];
const administratorRoles = [
  { value: 'usuario', label: 'Usuario común' },
  { value: 'medico', label: 'Nutriólogo' },
];

const roleLabels = {
  administrador: 'Administrador',
  medico: 'Nutriólogo',
  usuario: 'Usuario común',
};
const directoryGroups = [
  { role: 'administrador', title: 'Administradores', description: 'Cuentas con permisos para gestionar usuarios y nutriólogos.' },
  { role: 'medico', title: 'Nutriólogos', description: 'Nutriólogos y sus cuentas de acceso.' },
  { role: 'usuario', title: 'Usuarios', description: 'Cuentas de pacientes registradas en el sistema.' },
];

const emptyForm = {
  name: '',
  email: '',
  role: 'usuario',
};

function Usuarios() {
  const { user } = useOutletContext();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState('');
  const [updatingStatusUserId, setUpdatingStatusUserId] = useState('');
  const [unlockingUserId, setUnlockingUserId] = useState('');
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [directoryError, setDirectoryError] = useState('');
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRoles, setExpandedRoles] = useState([]);
  const isSuperuser = user?.role === 'superusuario';
  const isAdministrator = user?.role === 'administrador';
  const canManageUsers = isSuperuser || isAdministrator;
  const availableRoles = isAdministrator ? administratorRoles : roles;
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();

  useEffect(() => {
    let isMounted = true;
    if (!canManageUsers) {
      setIsLoading(false);
      return () => {
        isMounted = false;
      };
    }

    getUsers()
      .then((result) => {
        if (isMounted) setUsers(result.filter((account) => account.role !== 'superusuario'));
      })
      .catch((requestError) => {
        if (isMounted) {
          setDirectoryError(requestError.message || 'No se pudo cargar el directorio de usuarios.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [canManageUsers]);

  async function handleCreateUser(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsCreating(true);

    try {
      const newUser = await createUser(form);
      setUsers((currentUsers) => [newUser, ...currentUsers]);
      setForm(emptyForm);
      setNotice(`La cuenta de ${newUser.name} fue creada.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo crear la cuenta.');
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRoleChange(account, role) {
    if (role === account.role) return;
    setError('');
    setNotice('');
    setUpdatingUserId(account.id);

    try {
      const updatedUser = await updateUserRole(account.id, role);
      setUsers((currentUsers) => currentUsers.map((currentUser) => (
        currentUser.id === updatedUser.id ? updatedUser : currentUser
      )));
      setNotice(`Rol de ${updatedUser.name} actualizado.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar el rol.');
    } finally {
      setUpdatingUserId('');
    }
  }

  async function handleStatusChange(account) {
    const isActive = account.isActive === false;
    setError('');
    setNotice('');
    setUpdatingStatusUserId(account.id);
    try {
      const updatedUser = await updateUserStatus(account.id, isActive);
      setUsers((currentUsers) => currentUsers.map((currentUser) => (
        currentUser.id === updatedUser.id ? updatedUser : currentUser
      )));
      setNotice(`La cuenta de ${updatedUser.name} fue ${isActive ? 'desbloqueada' : 'bloqueada'}.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar el estado de la cuenta.');
    } finally {
      setUpdatingStatusUserId('');
    }
  }

  async function handleUnlockLogin(account) {
    setError('');
    setNotice('');
    setUnlockingUserId(account.id);
    try {
      const { temporaryPassword, ...updatedUser } = await unlockUserLogin(account.id);
      setUsers((currentUsers) => currentUsers.map((currentUser) => (
        currentUser.id === updatedUser.id ? updatedUser : currentUser
      )));
      setNotice(temporaryPassword
        ? `Se desbloqueó el acceso de ${updatedUser.name}. Su contraseña volvió a ser ${temporaryPassword} y deberá cambiarla al entrar.`
        : `Se desbloqueó el acceso de ${updatedUser.name}.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo desbloquear el acceso.');
    } finally {
      setUnlockingUserId('');
    }
  }

  async function handleDeleteAccount() {
    if (!accountToDelete) return;
    setError('');
    setNotice('');
    setIsDeleting(true);
    try {
      await deleteUser(accountToDelete.id);
      setUsers((currentUsers) => currentUsers.filter((currentUser) => currentUser.id !== accountToDelete.id));
      setNotice(`La cuenta de ${accountToDelete.name} fue eliminada por completo.`);
      setAccountToDelete(null);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo eliminar la cuenta.');
      setAccountToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  function toggleRole(role) {
    setExpandedRoles((currentRoles) => (
      currentRoles.includes(role)
        ? currentRoles.filter((currentRole) => currentRole !== role)
        : [...currentRoles, role]
    ));
  }

  function renderAccountRow(account) {
    const isProtectedAccount = account.role === 'superusuario';
    return (
      <tr key={account.id}>
        <td>
          <strong>{account.name}</strong>
          <span>{account.email}</span>
        </td>
        <td>
          <span className={`users-role-chip role-${account.role}`}>
            {roleLabels[account.role] || 'Usuario común'}
          </span>
        </td>
        {isSuperuser && (
          <td>
            {isProtectedAccount ? (
              <span className="users-protected-label"><FiShield aria-hidden="true" /> Protegido</span>
            ) : (
              <select
                aria-label={`Cambiar rol de ${account.name}`}
                disabled={updatingUserId === account.id}
                onChange={(event) => handleRoleChange(account, event.target.value)}
                value={account.role}
              >
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>{role.label}</option>
                ))}
              </select>
            )}
          </td>
        )}
        <td>
          {isProtectedAccount || (isAdministrator && !['usuario', 'medico'].includes(account.role)) ? (
            <span className="users-protected-label"><FiShield aria-hidden="true" /> Protegida</span>
          ) : (
            <div className="users-status-actions">
              <span className={`users-account-state${account.isActive === false ? ' is-blocked' : ''}`}>
                {account.loginLocked
                  ? 'Bloqueada por intentos'
                  : account.isActive === false ? 'Desactivada' : 'Activa'}
              </span>
              <span
                className="users-lock-counter"
                title="Veces que se ha bloqueado y desbloqueado esta cuenta"
              >
                <FiLock aria-hidden="true" /> {account.blockedCount || 0}
                <FiUnlock aria-hidden="true" /> {account.unblockedCount || 0}
              </span>
              {account.loginLocked ? (
                <button
                  className="users-status-button is-blocked"
                  disabled={unlockingUserId === account.id}
                  onClick={() => handleUnlockLogin(account)}
                  type="button"
                >
                  <FiUnlock aria-hidden="true" /> Desbloquear acceso
                </button>
              ) : (
                <button
                  className={`users-status-button${account.isActive === false ? ' is-blocked' : ''}`}
                  disabled={updatingStatusUserId === account.id}
                  onClick={() => handleStatusChange(account)}
                  type="button"
                >
                  {account.isActive === false
                    ? <><FiUnlock aria-hidden="true" /> Desbloquear</>
                    : <><FiLock aria-hidden="true" /> Bloquear</>}
                </button>
              )}
              {account.id !== user?.id && (
                <button
                  aria-label={`Eliminar cuenta de ${account.name}`}
                  className="users-delete-button"
                  onClick={() => setAccountToDelete(account)}
                  title="Eliminar cuenta"
                  type="button"
                >
                  <FiTrash2 aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </td>
      </tr>
    );
  }

  if (!canManageUsers) {
    return (
      <section className="users-access-denied" role="alert">
        <FiShield aria-hidden="true" />
        <h2>Acceso restringido</h2>
        <p>Solo el superusuario o un administrador pueden administrar cuentas.</p>
      </section>
    );
  }

  return (
    <div className="users-page">
      <section className="users-intro">
        <div className="users-intro-icon"><FiShield aria-hidden="true" /></div>
        <div>
          <p className="users-eyebrow">{isAdministrator ? 'GESTIÓN DE CUENTAS' : 'CONTROL DE ACCESO'}</p>
          <h2>{isAdministrator ? 'Panel de administración' : 'Administración de usuarios'}</h2>
          <p>
            {isAdministrator
              ? 'Crea cuentas de usuario y nutriólogos, y administra el acceso de los usuarios.'
              : 'Crea cuentas y asigna sus permisos desde un solo lugar.'}
          </p>
        </div>
        <div className="users-total" aria-label={`${users.length} cuentas registradas`}>
          <FiUsers aria-hidden="true" />
          <strong>{users.length}</strong>
          <span>cuentas</span>
        </div>
      </section>

      <section className="users-create-card" aria-labelledby="create-user-title">
        <div className="users-section-heading">
          <div className="users-section-icon"><FiUserPlus aria-hidden="true" /></div>
          <div>
            <h2 id="create-user-title">Crear cuenta</h2>
            <p>
              {isAdministrator
                ? 'Crea cuentas de usuario o nutriólogos. Todas inician con una contraseña temporal.'
                : 'Elige uno de los roles disponibles. Las cuentas nuevas inician con una contraseña temporal de primer acceso.'}
            </p>
          </div>
        </div>
        <form className="users-create-form" onSubmit={handleCreateUser}>
          <label>
            Nombre completo
            <input
              autoComplete="name"
              maxLength={80}
              name="name"
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
              value={form.name}
            />
          </label>
          <label>
            Correo electrónico
            <input
              autoComplete="email"
              name="email"
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
              type="email"
              value={form.email}
            />
          </label>
          <div className="users-temporary-password">
            <strong>Contraseña temporal de primer acceso</strong>
            <code>Temporal#123</code>
            <span>El usuario deberá cambiarla al iniciar sesión.</span>
          </div>
          <label>
            Rol
            <select
              name="role"
              onChange={(event) => setForm({ ...form, role: event.target.value })}
              value={form.role}
            >
              {availableRoles.map((role) => (
                <option key={role.value} value={role.value}>{role.label}</option>
              ))}
            </select>
          </label>
          <button className="users-submit" disabled={isCreating} type="submit">
            <FiUserPlus aria-hidden="true" />
            {isCreating ? 'Creando cuenta…' : form.role === 'medico' ? 'Crear nutriólogo' : 'Crear usuario'}
          </button>
        </form>
      </section>

      {(error || notice) && (
        <p className={`users-feedback${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>
          {error || notice}
        </p>
      )}

      <section className="users-directory" aria-labelledby="users-directory-title">
        <div className="users-section-heading">
          <div className="users-section-icon"><FiUsers aria-hidden="true" /></div>
          <div>
            <h2 id="users-directory-title">Directorio de cuentas</h2>
            <p>
              {isAdministrator
                ? 'Consulta nutriólogos y usuarios. Puedes bloquear o desbloquear ambas clases de cuenta.'
                : 'Consulta quién tiene acceso y actualiza sus roles.'}
            </p>
          </div>
        </div>
        {isSuperuser && !isLoading && !directoryError && users.length > 0 && (
          <label className="users-search">
            <FiSearch aria-hidden="true" />
            <span className="users-search-label">Buscar por nombre o correo</span>
            <input
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por nombre o correo"
              type="search"
              value={searchQuery}
            />
          </label>
        )}
        {isLoading ? (
          <p className="users-empty-state">Cargando usuarios…</p>
        ) : directoryError ? (
          <p className="users-feedback is-error" role="alert">{directoryError}</p>
        ) : users.length === 0 ? (
          <p className="users-empty-state">Aún no hay cuentas registradas.</p>
        ) : isSuperuser ? (
          <div className="users-role-sections">
            {directoryGroups.map((group) => {
              const groupUsers = users.filter((account) => (
                account.role === group.role
                && (!normalizedSearch
                  || account.name.toLocaleLowerCase().includes(normalizedSearch)
                  || account.email.toLocaleLowerCase().includes(normalizedSearch))
              ));
              if (normalizedSearch && groupUsers.length === 0) return null;
              const isExpanded = expandedRoles.includes(group.role) || Boolean(normalizedSearch);
              return (
                <section className="users-role-section" key={group.role}>
                  <button
                    aria-expanded={isExpanded}
                    className="users-role-toggle"
                    onClick={() => toggleRole(group.role)}
                    type="button"
                  >
                    <span className={`users-role-toggle-icon role-${group.role}`}><FiUsers aria-hidden="true" /></span>
                    <span className="users-role-toggle-copy">
                      <strong>{group.title}</strong>
                      <small>{group.description}</small>
                    </span>
                    <span className="users-role-count">{groupUsers.length}</span>
                    <FiChevronDown className={`users-role-chevron${isExpanded ? ' is-expanded' : ''}`} aria-hidden="true" />
                  </button>
                  {isExpanded && (
                    groupUsers.length === 0 ? (
                      <p className="users-role-empty">No hay cuentas de este rol.</p>
                    ) : (
                      <div className="users-table-scroll">
                        <table className="users-table">
                          <thead>
                            <tr>
                              <th scope="col">Usuario</th>
                              <th scope="col">Rol actual</th>
                              <th scope="col">Cambiar rol</th>
                              <th scope="col">Estado de cuenta</th>
                            </tr>
                          </thead>
                          <tbody>{groupUsers.map(renderAccountRow)}</tbody>
                        </table>
                      </div>
                    )
                  )}
                </section>
              );
            })}
            {normalizedSearch && !users.some((account) => (
              account.name.toLocaleLowerCase().includes(normalizedSearch)
              || account.email.toLocaleLowerCase().includes(normalizedSearch)
            )) && (
              <p className="users-empty-state">No se encontraron cuentas con ese nombre o correo.</p>
            )}
          </div>
        ) : (
          <div className="users-table-scroll">
            <table className="users-table">
              <thead>
                <tr>
                  <th scope="col">Usuario</th>
                  <th scope="col">Rol actual</th>
                  {isSuperuser && <th scope="col">Cambiar rol</th>}
                  <th scope="col">Estado de cuenta</th>
                </tr>
              </thead>
              <tbody>
                {users.map(renderAccountRow)}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {accountToDelete && (
        <div className="users-confirm-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
          <div className="users-confirm-panel">
            <span className="users-confirm-icon"><FiTrash2 aria-hidden="true" /></span>
            <h3 id="delete-account-title">¿Eliminar esta cuenta?</h3>
            <p>
              Se eliminará por completo la cuenta de <strong>{accountToDelete.name}</strong>
              {' '}({roleLabels[accountToDelete.role] || 'Usuario común'}).
              {accountToDelete.role === 'usuario' && ' También se borrarán su expediente, consultas, planes y alimentos asignados.'}
              {accountToDelete.role === 'medico' && ' Sus pacientes quedarán sin nutriólogo asignado hasta que se les asigne otro.'}
              {' '}Esta acción no se puede deshacer.
            </p>
            <div className="users-confirm-actions">
              <button disabled={isDeleting} onClick={() => setAccountToDelete(null)} type="button">Cancelar</button>
              <button className="is-danger" disabled={isDeleting} onClick={handleDeleteAccount} type="button">
                {isDeleting ? 'Eliminando…' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Usuarios;
