import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { FiCamera, FiCheck, FiSave, FiUser, FiX } from 'react-icons/fi';
import { updateOwnProfile } from '../../Assets/Components/Login/authStore.js';
import './Perfil.css';

// Teléfono: exactamente 10 dígitos. Cédula profesional: de 7 a 10 dígitos.
const onlyDigits = (value, max) => String(value || '').replace(/\D/g, '').slice(0, max);
const phoneDigits = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
};

const MAX_AVATAR_SIZE = 1024 * 1024;
const allowedAvatarTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
const profileRoles = {
  superusuario: {
    title: 'Perfil del superusuario',
    eyebrow: 'CUENTA PRINCIPAL',
    description: 'Personaliza tu cuenta principal y la información visible en el panel de control.',
    accountLabel: 'Superusuario',
  },
  administrador: {
    title: 'Perfil del administrador',
    eyebrow: 'CUENTA ADMINISTRATIVA',
    description: 'Actualiza tus datos personales de administrador. Tus permisos de gestión se mantienen sin cambios.',
    accountLabel: 'Administrador',
  },
  medico: {
    title: 'Perfil de nutriólogo',
    eyebrow: 'CUENTA DEL CONSULTORIO',
    description: 'Personaliza la información de tu cuenta profesional y la foto que aparece en tu panel.',
    accountLabel: 'Nutriólogo',
  },
  usuario: {
    title: 'Mi perfil',
    eyebrow: 'TU CUENTA PERSONAL',
    description: 'Actualiza tu nombre y foto para personalizar tu espacio personal.',
    accountLabel: 'Usuario',
  },
};
const emptyDoctorProfile = {
  phone: '',
  professionalTitle: '',
  specialty: '',
  professionalLicense: '',
  professionalBio: '',
  clinicAddress: '',
};

function readAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(file);
  });
}

function Perfil() {
  const { user, onRequireLogin, onUserUpdate } = useOutletContext();
  const profileContent = profileRoles[user?.role] || profileRoles.usuario;
  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [doctorProfile, setDoctorProfile] = useState({
    ...emptyDoctorProfile,
    phone: phoneDigits(user?.phone),
    professionalTitle: user?.professionalTitle || '',
    specialty: user?.specialty || '',
    professionalLicense: onlyDigits(user?.professionalLicense, 10),
    professionalBio: user?.professionalBio || '',
    clinicAddress: user?.clinicAddress || '',
  });
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setAvatar(user?.avatar || '');
    setDoctorProfile({
      ...emptyDoctorProfile,
      phone: phoneDigits(user?.phone),
      professionalTitle: user?.professionalTitle || '',
      specialty: user?.specialty || '',
      professionalLicense: onlyDigits(user?.professionalLicense, 10),
      professionalBio: user?.professionalBio || '',
      clinicAddress: user?.clinicAddress || '',
    });
  }, [
    user?.id,
    user?.name,
    user?.avatar,
    user?.phone,
    user?.professionalTitle,
    user?.specialty,
    user?.professionalLicense,
    user?.professionalBio,
    user?.clinicAddress,
  ]);

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setSaveMessage('');
    if (!allowedAvatarTypes.has(file.type)) {
      setError('Elige una imagen PNG, JPG o WebP.');
      return;
    }
    if (file.size === 0 || file.size > MAX_AVATAR_SIZE) {
      setError('La foto debe tener contenido y no superar 1 MB.');
      return;
    }
    try {
      setAvatar(await readAvatar(file));
    } catch (readError) {
      setError(readError.message || 'No se pudo leer la imagen seleccionada.');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaveMessage('');
    if (!name.trim() || name.trim().length > 80) {
      setError('El nombre debe tener entre 1 y 80 caracteres.');
      return;
    }
    if (user?.role === 'medico') {
      if (doctorProfile.phone && doctorProfile.phone.length !== 10) {
        setError('El teléfono debe tener exactamente 10 dígitos.');
        return;
      }
      if (doctorProfile.professionalLicense && !/^\d{7,10}$/.test(doctorProfile.professionalLicense)) {
        setError('La cédula profesional debe tener entre 7 y 10 dígitos.');
        return;
      }
    }
    setIsSaving(true);
    try {
      const updatedUser = await updateOwnProfile({
        name: name.trim(),
        avatar,
        ...(user.role === 'medico' ? doctorProfile : {}),
      });
      onUserUpdate?.(updatedUser);
      setName(updatedUser.name);
      setAvatar(updatedUser.avatar || '');
      if (user.role === 'medico') {
        setDoctorProfile({
          ...emptyDoctorProfile,
          phone: phoneDigits(updatedUser.phone),
          professionalTitle: updatedUser.professionalTitle || '',
          specialty: updatedUser.specialty || '',
          professionalLicense: onlyDigits(updatedUser.professionalLicense, 10),
          professionalBio: updatedUser.professionalBio || '',
          clinicAddress: updatedUser.clinicAddress || '',
        });
      }
      setSaveMessage('Tu perfil se guardó correctamente.');
    } catch (saveError) {
      setError(saveError.message || 'No se pudo guardar tu perfil.');
    } finally {
      setIsSaving(false);
    }
  }

  if (!user) {
    return (
      <section className="profile-card profile-signed-out">
        <h2>Inicia sesión para ver tu perfil</h2>
        <button className="profile-save-button" onClick={onRequireLogin} type="button">
          Iniciar sesión
        </button>
      </section>
    );
  }

  return (
    <div className="profile-page">
      <header className="profile-heading">
        <p className="profile-eyebrow">{profileContent.eyebrow}</p>
        <h2>{profileContent.title}</h2>
        <p>{profileContent.description} Tu correo no se puede modificar.</p>
      </header>

      <form className="profile-card" onSubmit={handleSubmit}>
        <div className={`profile-role-banner profile-role-${user.role}`}>
          <span>{profileContent.accountLabel}</span>
          <small>Los permisos de tu cuenta se administran según tu rol.</small>
        </div>
        <div className="profile-photo-section">
          <div className="profile-photo" aria-label={`Foto de perfil de ${profileContent.accountLabel.toLowerCase()}`}>
            {avatar ? <img alt="Vista previa de tu foto de perfil" src={avatar} /> : <FiUser aria-hidden="true" />}
          </div>
          <div className="profile-photo-controls">
            <label className="profile-upload-button" htmlFor="profile-avatar">
              <FiCamera aria-hidden="true" /> Cambiar foto de perfil
            </label>
            <input
              accept="image/png,image/jpeg,image/webp"
              className="profile-file-input"
              id="profile-avatar"
              onChange={handleAvatarChange}
              type="file"
            />
            {avatar && (
              <button
                className="profile-remove-photo"
                onClick={() => {
                  setAvatar('');
                  setSaveMessage('');
                }}
                type="button"
              >
                <FiX aria-hidden="true" /> Quitar foto
              </button>
            )}
            <small>PNG, JPG o WebP. Máximo 1 MB.</small>
          </div>
        </div>

        <div className="profile-fields">
          <label htmlFor="profile-name">Nombre de usuario</label>
          <input
            autoComplete="name"
            id="profile-name"
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
              setSaveMessage('');
            }}
            required
            value={name}
          />

          <label htmlFor="profile-email">Correo electrónico</label>
          <input id="profile-email" readOnly value={user?.email || ''} />
        </div>

        {user.role === 'medico' && (
          <section className="doctor-profile-fields" aria-labelledby="doctor-profile-title">
            <header>
              <p className="profile-eyebrow">IDENTIDAD PROFESIONAL</p>
              <h3 id="doctor-profile-title">Información del consultorio</h3>
              <p>Estos datos ayudan a tus pacientes a identificarte y contactarte.</p>
            </header>
            <div className="profile-fields doctor-profile-grid">
              <label htmlFor="doctor-professional-title">Título profesional</label>
              <input
                autoComplete="organization-title"
                id="doctor-professional-title"
                maxLength={100}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, professionalTitle: event.target.value })}
                placeholder="Ej. Licenciado en Nutrición"
                value={doctorProfile.professionalTitle}
              />
              <label htmlFor="doctor-specialty">Especialidad</label>
              <input
                id="doctor-specialty"
                maxLength={100}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, specialty: event.target.value })}
                placeholder="Ej. Medicina interna"
                value={doctorProfile.specialty}
              />
              <label htmlFor="doctor-license">Cédula profesional</label>
              <input
                id="doctor-license"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, professionalLicense: onlyDigits(event.target.value, 10) })}
                pattern="\d{7,10}"
                placeholder="De 7 a 10 dígitos"
                title="La cédula profesional debe tener entre 7 y 10 dígitos"
                value={doctorProfile.professionalLicense}
              />
              <small className="profile-field-hint">Solo números, de 7 a 10 dígitos.</small>
              <label htmlFor="doctor-phone">Teléfono profesional</label>
              <input
                autoComplete="tel"
                id="doctor-phone"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, phone: onlyDigits(event.target.value, 10) })}
                pattern="\d{10}"
                placeholder="10 dígitos, ej. 5512345678"
                title="El teléfono debe tener exactamente 10 dígitos"
                type="tel"
                value={doctorProfile.phone}
              />
              <small className="profile-field-hint">10 dígitos. Es el número de WhatsApp que verán tus pacientes.</small>
              <label htmlFor="doctor-clinic-address">Dirección del consultorio</label>
              <input
                autoComplete="street-address"
                id="doctor-clinic-address"
                maxLength={240}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, clinicAddress: event.target.value })}
                value={doctorProfile.clinicAddress}
              />
              <label htmlFor="doctor-bio">Presentación profesional</label>
              <textarea
                id="doctor-bio"
                maxLength={1200}
                onChange={(event) => setDoctorProfile({ ...doctorProfile, professionalBio: event.target.value })}
                placeholder="Comparte brevemente tu experiencia y enfoque de atención."
                rows={4}
                value={doctorProfile.professionalBio}
              />
            </div>
          </section>
        )}

        {error && <p className="profile-error" role="alert">{error}</p>}
        {saveMessage && <p className="profile-success" role="status"><FiCheck aria-hidden="true" /> {saveMessage}</p>}
        <div className="profile-actions">
          <button className="profile-save-button" disabled={isSaving} type="submit">
            <FiSave aria-hidden="true" />
            {isSaving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Perfil;
