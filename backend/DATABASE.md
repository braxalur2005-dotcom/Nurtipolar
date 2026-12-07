# Base de datos de Polar

En el modo normal, los datos se guardan en MongoDB, en el **mismo cluster y base de datos** de tu `MONGO_URI`. La modalidad de demostración del navegador es independiente y se describe al final de esta página.

- **Cluster:** `Cluster1` (cluster1.edowbr3.mongodb.net)
- **Base de datos:** `test` (MongoDB usa `test` cuando la URI no trae un nombre de base)
- **Dónde verlo:** MongoDB Atlas → **Database** → **Cluster1** → **Browse Collections** → **test**

Las colecciones se crean solas cada vez que arranca el backend (`npm start`). También puedes crearlas sin arrancar la API:

```bash
cd backend
npm run db:init
```

El comando muestra una tabla con cada colección y cuántos documentos tiene. Es seguro repetirlo.

## Colecciones (una por sección)

| Colección | Sección de la app | Qué guarda |
|---|---|---|
| `users` | Login, Usuarios, Perfil | Cuentas, roles, bloqueos y los contadores `blockedCount` / `unblockedCount` (veces que se bloqueó y desbloqueó la cuenta) |
| `medicalrecords` | Expediente médico, Pacientes | Un expediente por paciente y su nutriólogo asignado |
| `consultas` | **Consultas** y **Calendario** | Citas: paciente, nutriólogo, fecha, hora, tipo, motivo y estado |
| `notificaciones` | Campanita | Avisos entre roles, con enlace a la sección y si ya se leyeron |
| `planes_nutricionales` | Planes nutricionales | Plan por paciente: objetivo, calorías, % de carbohidratos/proteínas/grasas, adherencia, fechas y `harrisBenedict` (sexo, peso, altura, edad y gasto energético basal calculado con la fórmula de 1984) |
| `alimentos` | Catálogo de alimentos | Catálogo general con valores nutricionales (se carga con 10 alimentos) |
| `alimentos_asignados` | Mis alimentos (paciente) | Qué alimento le asignó el nutriólogo a qué paciente, con su indicación |
| `movimientos_financieros` | Finanzas | Cobros y pagos; se generan solos al completar consultas y asignar planes |

`users` y `medicalrecords` ya existían; no se renombraron para no perder tus datos.

### Secciones que no tienen colección propia
- **Calendario**: es otra vista de `consultas`. Si tuviera su propia colección, un cambio de día en Consultas no se reflejaría en el calendario.
- **Reportes** y los dashboards: se calculan al momento con las colecciones de arriba.

## Relaciones

```
users ──┬─< pacientes             (user = cuenta del paciente, medicoAsignado = nutriólogo)
        ├─< medicalrecords        (owner = paciente, assignedDoctor = nutriólogo)
        ├─< solicitudes           (user, requestedBy = nutriólogo, doctor, completedBy)
        ├─< consultas             (patient, doctor)
        ├─< planes_nutricionales  (patient, doctor)
        ├─< alimentos_asignados   (patient, doctor) >── alimentos (food)
        ├─< notificaciones        (recipient)
        └─< movimientos_financieros (createdBy; consulta / plan cuando son automáticos)
```

## Qué se guarda en cada acción

| Acción | Colecciones que cambian | Notificación |
|---|---|---|
| Una persona se registra | `users` (`accountStatus: pendiente`), `solicitudes`, `pacientes` | A administradores y superusuario |
| Un nutriólogo pide dar de alta a un paciente | `solicitudes` | A administradores y superusuario |
| Administración completa una solicitud | `solicitudes`, `users` (contraseña temporal `Temporal#123`), `medicalrecords`, `pacientes` | Al paciente, al nutriólogo asignado y al nutriólogo que la pidió |
| Un nutriólogo crea a un paciente | `users`, `medicalrecords`, `pacientes` (origen `alta_directa`) | A administradores y superusuario: "Un nutriólogo creó a un paciente" |
| Paciente solicita consulta | `consultas` | Al nutriólogo (o a administración si aún no tiene) |
| Nutriólogo confirma / reprograma / cancela | `consultas` | Al paciente |
| Nutriólogo completa una consulta | `consultas`, `movimientos_financieros` | Al paciente |
| Nutriólogo asigna o actualiza un plan | `planes_nutricionales`, `movimientos_financieros` | Al paciente |
| Nutriólogo asigna un alimento | `alimentos_asignados` | Al paciente |
| Administrador asigna nutriólogo a un paciente | `medicalrecords`, `consultas` pendientes | Al nutriólogo y al paciente |
| Administrador crea, bloquea o elimina una cuenta | `users` (y lo relacionado al eliminar) | Al superusuario |
| 3 intentos fallidos de contraseña | `users` (`loginLocked`, `blockedCount`), `pacientes` (estado bloqueado) | Al nutriólogo del paciente y a administración (el superusuario nunca se bloquea) |
| Desbloquear una cuenta (solo administrador o superusuario) | `users` (`loginLocked`, `unblockedCount`; a pacientes se les restablece `Temporal#123`) | A la persona desbloqueada |
| Un nutriólogo avisa que su paciente está bloqueado | `notificaciones` (el nutriólogo no desbloquea) | A administradores y superusuario |
| Eliminar un paciente | `users`, `medicalrecords`, `consultas`, `planes_nutricionales`, `alimentos_asignados`, `notificaciones` | Al nutriólogo |

## Variables opcionales (`backend/.env`)

```
CONSULTA_PRICE=650   # cobro automático al completar una consulta
PLAN_PRICE=1500      # cobro automático al asignar un plan
```

## Demostración local en el navegador

En la pantalla de inicio de sesión puedes elegir una cuenta de demostración para entrar como superusuario, administrador, nutriólogo o paciente. La demostración crea cuatro nutriólogos, ocho pacientes y ejemplos relacionados de expedientes, consultas, planes, alimentos, solicitudes, notificaciones y finanzas, con actividad desde el 12 de noviembre hasta la fecha actual.

Los cambios se guardan en `localStorage` del navegador actual y no se envían a la API ni a MongoDB. Se conservan al recargar la página, pero no se comparten entre navegadores o dispositivos. Usa **Salir** en la banda de demostración para volver al acceso normal. Todos los nombres y datos clínicos de esta modalidad son ficticios.

## Correos (opcional)

Al registrarse y al completarse una solicitud la plataforma intenta enviar un correo al paciente. Para que se envíen de verdad:

```bash
cd backend
npm install nodemailer
```

y agrega en `backend/.env`: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM`. Sin esto todo funciona igual y solo se deja un aviso en la consola.
