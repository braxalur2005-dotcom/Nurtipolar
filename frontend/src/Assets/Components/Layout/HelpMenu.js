import { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiHelpCircle, FiMail, FiMessageCircle } from 'react-icons/fi';
import { getMedicalRecord } from '../Login/authStore.js';
import './HelpMenu.css';

// Lada de México: los teléfonos se guardan con 10 dígitos
const WHATSAPP_COUNTRY_CODE = '52';

const FAQ_PACIENTE = [
  ['¿Cómo pido una consulta?', 'Entra a “Consultas” y toca “Solicitar consulta”. Elige el día y la hora que prefieras y cuéntale a tu nutriólogo el motivo. Él recibirá un aviso y te confirmará la cita o te propondrá otro horario.'],
  ['¿Dónde veo mi plan de alimentación?', 'En “Planes nutricionales”. Ahí aparece el plan que tu nutriólogo preparó para ti, con tus calorías, la gráfica de carbohidratos, proteínas y grasas, y qué tanto lo has seguido.'],
  ['¿Qué son los alimentos de mi catálogo?', 'Son los alimentos que tu nutriólogo te recomienda. Ahí ves cuántas calorías tienen y, si tu nutriólogo dejó una indicación, cuándo conviene comerlos.'],
  ['¿Quién llena mi expediente médico?', 'Tu nutriólogo. Él lo abre y lo va actualizando en tus consultas, así que tú no necesitas llenarlo.'],
  ['¿Cómo veo mis citas?', 'En “Calendario” aparecen todas tus citas por día, y en “Consultas” puedes ver su estado: pendiente, confirmada o completada.'],
  ['Mi cuenta se bloqueó, ¿qué hago?', 'Después de 3 intentos fallidos la cuenta se bloquea por seguridad. Avisa a tu nutriólogo: él le pide al administrador que la desbloquee (tu nutriólogo no puede desbloquearla). Al entrar de nuevo usarás la contraseña temporal Temporal#123 y el sistema te pedirá crear una nueva.'],
  ['Olvidé mi contraseña', 'Avisa a tu nutriólogo para que le pida ayuda al administrador. Te darán una contraseña temporal que deberás cambiar la primera vez que entres.'],
  ['¿Quién puede ver mi información?', 'Solo tú y tu nutriólogo asignado. Tus datos médicos no se comparten con otros pacientes.'],
];

const FAQ_MEDICO = [
  ['¿Cómo confirmo o cambio una consulta?', 'En “Consultas” verás las solicitudes de tus pacientes. Toca “Confirmar” para aceptarla o “Cambiar día u hora” para proponer otro horario. Tu paciente recibe un aviso en su campanita.'],
  ['¿Cómo agendo una consulta para un paciente?', 'En “Consultas” toca “Agendar nueva consulta”, elige a tu paciente, el día y la hora (mañana o tarde) y listo: queda confirmada y se refleja en el calendario de ambos.'],
  ['¿Cómo asigno un plan nutricional?', 'En “Planes nutricionales” toca “Nuevo plan nutricional”. Puedes calcular el gasto energético basal con la fórmula de Harris-Benedict y usarlo como meta calórica. Para cambiarlo después, toca el lápiz del plan.'],
  ['¿Cómo asigno alimentos a un paciente?', 'En “Alimentos” toca “Asignar a paciente” en el alimento que quieras, elige a tu paciente y, si quieres, escribe una indicación. Tu paciente solo ve los alimentos que tú le asignas.'],
  ['¿Cómo abro el expediente de un paciente nuevo?', 'En “Expediente médico” toca “Abrir nuevo expediente”. Ahí capturas sus datos y se crea su cuenta con la contraseña temporal Temporal#123. También puedes pedir su alta desde “Solicitudes”.'],
  ['Un paciente no puede entrar, ¿qué hago?', 'Si falló 3 veces su contraseña, su cuenta se bloquea y en “Pacientes” verás el aviso. Tú no puedes desbloquearla: toca la campana de su fila para avisar al administrador, que la desbloquea y le devuelve la contraseña temporal Temporal#123.'],
  ['¿Cómo me contactan mis pacientes?', 'Por WhatsApp y correo. Revisa que en “Perfil” tu teléfono tenga 10 dígitos y tu correo sea el correcto: ahí se toman tus datos de contacto.'],
  ['¿Para qué sirve la campanita?', 'Te avisa cuando un paciente solicita una consulta, cancela, completa su expediente o cuando administración te asigna un paciente nuevo.'],
];

const FAQ_ADMINISTRADOR = [
  ['¿Cómo asigno un nutriólogo a un paciente?', 'En “Expediente médico” elige al paciente y asígnale su nutriólogo. Tanto el nutriólogo como el paciente reciben un aviso, y las solicitudes de cita que estaban esperando pasan a la agenda del nutriólogo.'],
  ['¿Cómo desbloqueo una cuenta?', 'En “Usuarios” busca la cuenta bloqueada y toca “Desbloquear acceso”. Si es un paciente, su contraseña vuelve a Temporal#123 y deberá cambiarla al entrar. Cada cuenta muestra cuántas veces se bloqueó y desbloqueó.'],
  ['¿Cómo creo una cuenta?', 'En “Usuarios” usa el formulario de nueva cuenta: elige si es nutriólogo o usuario, escribe su nombre y correo, y se crea con la contraseña temporal.'],
  ['¿Cómo elimino una cuenta?', 'En “Usuarios” toca la papelera de la fila. Puedes eliminar nutriólogos y usuarios; al eliminar un usuario se borra también su expediente, consultas, planes y alimentos. Esta acción no se puede deshacer.'],
  ['¿Dónde veo los planes y los pacientes de cada nutriólogo?', 'En “Planes nutricionales” ves el plan elegido por cada usuario y su progreso, y en “Pacientes” los pacientes que atiende cada nutriólogo.'],
  ['¿Para qué sirve la campanita?', 'Te avisa cuando un nutriólogo abre un expediente nuevo, cuando una cuenta se bloquea por intentos fallidos o cuando un paciente solicita una consulta y aún no tiene nutriólogo.'],
];

const FAQ_INVITADO = [
  ['¿Cómo inicio sesión?', 'Toca “Iniciar sesión” en la parte de abajo del menú lateral, escribe tu correo y tu contraseña y entra a tu panel.'],
  ['¿Cómo creo una cuenta?', 'En la ventana de inicio de sesión toca “Regístrate”, llena tus datos y crea tu contraseña. Tu nutriólogo o un administrador te asignará un nutriólogo.'],
  ['¿Qué puedo ver sin iniciar sesión?', 'Solo el dashboard y la configuración. Para ver tu plan, tus consultas y tus alimentos necesitas iniciar sesión.'],
  ['¿Cómo recibo atención nutricional?', 'Una vez que tengas tu cuenta, un administrador te asigna un nutriólogo y desde “Consultas” podrás solicitarle tu primera cita.'],
  ['Olvidé mi contraseña', 'Pídele a tu nutriólogo o al administrador que te ayude a recuperarla. Te darán una contraseña temporal que deberás cambiar al entrar.'],
];

// Las preguntas frecuentes se adaptan al panel de cada persona
const FAQ_BY_ROLE = {
  usuario: FAQ_PACIENTE,
  medico: FAQ_MEDICO,
  administrador: FAQ_ADMINISTRADOR,
  invitado: FAQ_INVITADO,
};

function whatsappUrl(phone, name) {
  const digits = String(phone || '').replace(/\D/g, '');
  const number = digits.length === 10 ? `${WHATSAPP_COUNTRY_CODE}${digits}` : digits;
  const text = encodeURIComponent(`Hola ${name}, soy tu paciente en Polar y necesito ayuda.`);
  return `https://wa.me/${number}?text=${text}`;
}

// Botón de ayuda de la barra superior: contacto con el nutriólogo asignado y preguntas frecuentes.
function HelpMenu({ isSignedIn, role }) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [doctor, setDoctor] = useState(null);
  const [isLoadingDoctor, setIsLoadingDoctor] = useState(false);
  const [openQuestion, setOpenQuestion] = useState(-1);
  const isPatient = isSignedIn && role === 'usuario';
  const faq = FAQ_BY_ROLE[isSignedIn ? role : 'invitado'] || FAQ_INVITADO;

  useEffect(() => {
    if (!isOpen || !isPatient || doctor !== null) return undefined;
    let isMounted = true;
    setIsLoadingDoctor(true);
    getMedicalRecord()
      .then((result) => {
        if (isMounted) setDoctor(result?.record?.assignedDoctor || false);
      })
      .catch(() => {
        if (isMounted) setDoctor(false);
      })
      .finally(() => {
        if (isMounted) setIsLoadingDoctor(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isOpen, isPatient, doctor]);

  // Si cambia la persona, se vuelve a consultar su nutriólogo
  useEffect(() => {
    setDoctor(null);
  }, [isSignedIn, role]);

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

  // El superusuario no tiene botón de ayuda
  if (isSignedIn && role === 'superusuario') return null;

  const hasDoctorPhone = doctor && String(doctor.phone || '').replace(/\D/g, '').length >= 10;

  return (
    <div className="help-menu" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="Ayuda y contacto"
        className="help-button"
        onClick={() => setIsOpen((open) => !open)}
        title="Ayuda y contacto"
        type="button"
      >
        <FiHelpCircle aria-hidden="true" />
      </button>

      {isOpen && (
        <section className="help-panel" aria-label="Ayuda y contacto">
          <h2>¿Necesitas ayuda?</h2>

          {isPatient && (
            <div className="help-contact">
              <h3>Habla con tu nutriólogo</h3>
              {isLoadingDoctor ? (
                <p className="help-muted" role="status">Buscando a tu nutriólogo…</p>
              ) : !doctor ? (
                <p className="help-muted">Todavía no tienes un nutriólogo asignado. Cuando se te asigne uno, aquí aparecerá su contacto.</p>
              ) : (
                <>
                  <p className="help-doctor">{doctor.name}{doctor.specialty ? ` · ${doctor.specialty}` : ''}</p>
                  {hasDoctorPhone ? (
                    <a
                      className="help-option help-whatsapp"
                      href={whatsappUrl(doctor.phone, doctor.name)}
                      onClick={() => setIsOpen(false)}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <FiMessageCircle aria-hidden="true" />
                      <span><strong>WhatsApp</strong><small>Escríbele directo a tu nutriólogo</small></span>
                    </a>
                  ) : (
                    <p className="help-muted">Tu nutriólogo aún no registró su WhatsApp.</p>
                  )}
                  {doctor.email && (
                    <a className="help-option" href={`mailto:${doctor.email}`} onClick={() => setIsOpen(false)}>
                      <FiMail aria-hidden="true" />
                      <span><strong>Correo electrónico</strong><small>{doctor.email}</small></span>
                    </a>
                  )}
                </>
              )}
            </div>
          )}

          <div className="help-faq">
            <h3>Preguntas frecuentes</h3>
            <ul>
              {faq.map(([question, answer], index) => (
                <li key={question}>
                  <button
                    aria-expanded={openQuestion === index}
                    onClick={() => setOpenQuestion(openQuestion === index ? -1 : index)}
                    type="button"
                  >
                    <span>{question}</span>
                    <FiChevronDown aria-hidden="true" className={openQuestion === index ? 'is-open' : ''} />
                  </button>
                  {openQuestion === index && <p>{answer}</p>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

export default HelpMenu;
