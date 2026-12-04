# 🚌 Reserbus

**Reserva de pasajes de bus con varias empresas, al estilo redBus.**

Sistema web donde el viajero busca un origen y un destino, y Reserbus le arma el recorrido combinando tramos de distintas empresas si hace falta. Cada empresa gestiona su flota, rutas y planes; un administrador gestiona la plataforma. Es un proyecto académico: los usuarios de prueba son ficticios y no hay pasarela de pago (los avisos se envían por correo).

---

## ✨ Qué hace

- 🔎 **Búsqueda por departamento y conexiones entre empresas:** se busca de departamento a departamento (por ejemplo, *Arequipa a Puno*) y se filtra por terminal de embarque y de llegada, por servicios del bus y por orden (llegada, precio o trasbordos). La app no muestra planes completos, sino los **tramos de cada plan que calzan** con la búsqueda, y puede combinar empresas con trasbordos que respetan los horarios.
- 💺 **Reserva con asientos concretos:** mapa de asientos por tipo de bus, hasta N pasajeros por reserva (configurable), precarga de los datos del pasajero 1 y aviso si alguien tomó un asiento mientras tanto.
- ⏱️ **Hold de asientos:** al pulsar **Continuar** los asientos quedan retenidos con cuenta regresiva (10 min por defecto) hasta confirmar. Si vence, se liberan solos.
- 🎟️ **Mis viajes y boleto:** detalle de cada reserva, **boleto en PDF** descargable, **boleto por correo** e **historial de viajes en PDF**. Cancelación de la reserva completa hasta X horas antes de la salida (configurable).
- 🏢 **Panel de empresa:** resumen del día con ventas, salidas con ocupación y **manifiesto de pasajeros en PDF**, planes, rutas y tarifas por tramo, flota (tipos de bus, tipos de asiento, buses y servicios) y personal (choferes y administrativos).
- 🛡️ **Panel de administrador:** parámetros de la plataforma, empresas, personas (deshabilitar sin borrar historial, con reenvío de invitación) y catálogo compartido (países, departamentos, terminales, tramos y servicios). Listados en **PDF**.
- ⚙️ **Parámetros editables:** hold de reserva, pasajeros por reserva, límite de cancelación, cierre de venta, espera mínima y máxima de trasbordo, días a la venta de un plan, health check y tareas en paralelo.
- 🧾 **Panel de tareas:** PDF, boletos por correo y generación de salidas corren en segundo plano con avance, cola, reintentos automáticos y reintento manual. Siguen aunque se cierre la sesión o la pestaña.
- 🔐 **Autenticación:** registro con correo, contraseña y **código de 6 dígitos**; inicio de sesión con **Google** (completa su perfil la primera vez); recuperación de contraseña; invitaciones por correo para empresas, trabajadores y administradores. Quien se registra con Google también puede entrar con correo y contraseña.
- 👤 **Mi cuenta:** editar datos, teléfono opcional (sin código de país, que sale del país elegido), cambio de correo con código y **eliminar cuenta**.
- ✉️ **Contacto:** formulario público que llega por correo con Brevo.
- 🩺 **Health check al abrir la app:** espera a que el server y la base de datos despierten (útil con planes gratuitos que se pausan) y lo muestra como tarea.
- 🎨 **Front futurista:** escena 3D en el inicio, animaciones y estilos con utility classes (Tailwind).

---

## 🧪 Probar la aplicación

| 🔗 | Servicio | URL |
|---|---|---|
| 🖥️ | **Client** | https://cdx-reserbus.vercel.app |
| ⚙️ | **Server (API)** | https://cdx-reserbus-server.vercel.app |

### Usuarios de prueba y roles

Todos usan la contraseña `12345678`.

| Rol | Perfil | Correo | Qué puede hacer |
|---|---|---|---|
| 🛡️ `ADMIN` | `administrador` | `administrador@reserbus.com` | Gestiona empresas, personas, catálogo y parámetros de la plataforma. No pertenece a ninguna empresa. |
| 🏢 `EMPRESA` | `trabajador` (tipo `ADMINISTRATIVO`) | `trabajador@reserbus.com` a `trabajador12@reserbus.com` | Un administrativo por cada una de las 12 empresas. Gestiona flota, tarifas, rutas, planes, personal, salidas y ventas de **su** empresa. |
| 🧑‍✈️ Chofer | `trabajador` (tipo `CHOFER`) | Sin cuenta | **No tiene acceso al sistema** (ni correo ni contraseña de acceso). Solo se asigna a planes. Su correo es un dato de contacto y puede registrarse como viajero con él. |
| 🧳 `VIAJERO` | `viajero` | `viajero@reserbus.com`, `viajero2@reserbus.com`, `viajero3@reserbus.com` | Busca, reserva, confirma y cancela sus viajes. |

### Probar el flujo de reserva

1. Inicia sesión como **viajero** (o entra sin sesión para buscar).
2. En el inicio elige un origen, un destino y una fecha (hay salidas desde hoy hasta 6 meses adelante).
3. Prueba los filtros de terminal y servicios, y ordena por precio o por trasbordos.
4. Elige un resultado, selecciona asientos y pulsa **Continuar**: empieza la cuenta regresiva del hold.
5. Revisa el resumen, **confirma** y descarga el boleto en PDF o recíbelo por correo desde **Mis viajes**.

---

## 🧰 Stack

| Capa | Tecnologías |
|---|---|
| 🎨 **Front** | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Formik y Yup, Axios, date-fns, Three.js (React Three Fiber y drei), Motion y Lucide |
| ⚙️ **Back** | Node.js, Express 5, Sequelize, pdf-lib (PDF) |
| 🗃️ **Base de datos** | PostgreSQL en Supabase (schema `reserbus`) |
| 🔑 **Autenticación** | Supabase Auth (correo y contraseña, y Google), tokens validados con JWKS usando `jose` |
| ✉️ **Correo** | Brevo |
| ☁️ **Despliegue** | Vercel (dos proyectos: client y server) |

### 🏗️ Arquitectura

```mermaid
flowchart LR
    U(["🧑 Navegador"]):::user --> C["🖥️ Client React<br/>Vercel"]:::front
    C -->|"login"| A["🔐 Supabase Auth"]:::auth
    C -->|"REST + JWT"| S["⚙️ Server Express<br/>Vercel"]:::back
    S -->|"valida JWT con JWKS"| A
    S -->|"Sequelize"| D[("🗃️ Postgres<br/>Supabase")]:::db
    S -->|"códigos, boletos<br/>y contacto"| M["✉️ Brevo"]:::mail
    S -->|"tareas en segundo plano<br/>(waitUntil)"| S

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px
    classDef front fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px
    classDef auth fill:#dcfce7,stroke:#16a34a,color:#14532d,stroke-width:2px
    classDef back fill:#ede9fe,stroke:#7c3aed,color:#4c1d95,stroke-width:2px
    classDef db fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px
    classDef mail fill:#ffedd5,stroke:#ea580c,color:#7c2d12,stroke-width:2px
```

### 🗄️ Modelo de datos

El DDL completo está en [`server/supabase/schema.sql`](./server/supabase/schema.sql).

```mermaid
erDiagram
    PAIS ||--o{ DEPARTAMENTO : tiene
    DEPARTAMENTO ||--o{ TERMINAL : tiene
    TERMINAL ||--o{ TRAMO : "origen y destino"

    EMPRESA ||--o{ TRABAJADOR : emplea
    EMPRESA ||--o{ TIPO_BUS : define
    TIPO_BUS ||--o{ BUS : "modelo de"
    EMPRESA ||--o{ RUTA : define
    RUTA ||--o{ RUTA_HAS_TRAMO : ordena
    TRAMO ||--o{ RUTA_HAS_TRAMO : "forma parte"
    RUTA ||--o{ HORARIO : tiene
    EMPRESA ||--o{ PLAN : arma
    PLAN ||--o{ PLAN_HAS_BUS : usa
    PLAN ||--o{ PLAN_HAS_TRABAJADOR : "asigna choferes"

    PLAN ||--o{ TRAMO_PROGRAMADO : genera
    BUS ||--o{ TRAMO_PROGRAMADO : recorre

    VIAJERO ||--o{ VIAJE : reserva
    VIAJE ||--o{ PASAJERO : incluye
    VIAJE ||--o{ VIAJE_HAS_TRAMO_PROGRAMADO : patas
    TRAMO_PROGRAMADO ||--o{ VIAJE_HAS_TRAMO_PROGRAMADO : "se reserva en"
    PASAJERO ||--o{ PASAJE : tiene
    TRAMO_PROGRAMADO ||--o{ PASAJE : "asiento en"
```

| Grupo | Tablas | Para qué sirven |
|---|---|---|
| 🌎 Ubicación y red | `pais`, `departamento`, `terminal`, `tramo` | Globales, compartidas entre empresas. `pais` guarda `desfase_utc_min` y `codigo_telefono`. El distrito va dentro de `terminal.direccion`. |
| 👤 Actores y accesos | `administrador`, `empresa`, `trabajador`, `viajero`, `verificacion_codigo`, `sesion` | Perfiles enlazados a Supabase Auth por `auth_id`, códigos de 6 dígitos (guardados como HMAC) y sesiones de trabajo. |
| 🚍 Flota y tarifas | `tipo_bus`, `tipo_asiento`, `tipo_bus_has_tipo_asiento`, `tarifa`, `bus`, `servicio`, `bus_has_servicio` | Todo por empresa. El tipo de bus define filas y asientos por fila (sin tabla de asientos). La tarifa es por tipo de bus y tramo. Los servicios pueden ser generales o propios de una empresa. |
| 🛣️ Rutas y planes | `ruta`, `ruta_has_tramo`, `horario`, `plan`, `plan_has_bus`, `plan_has_trabajador` | Un plan es ruta + horario + buses + choferes. |
| 🎟️ Operación y reservas | `tramo_programado`, `viaje`, `pasajero`, `viaje_has_tramo_programado`, `pasaje` | `tramo_programado` es un bus recorriendo un tramo de un plan en una fecha: la arista de la búsqueda y la unidad que se reserva. |
| 🧾 Sistema | `tarea`, `parametro` | Cola de tareas en segundo plano y parámetros de la plataforma. |

---

## 📁 Estructura del repositorio

```
Reserbus/
├── client/                         Front React + TypeScript
│   ├── public/                     Logos e ilustraciones
│   └── src/
│       ├── app/                    Rutas principales (App.tsx)
│       ├── components/             Header, escena 3D, layout de paneles, tablas y UI compartida
│       ├── lib/                    Cliente de la API, Supabase, health check, fechas y utilidades
│       └── features/
│           ├── account/            Mi cuenta (datos, teléfono, correo, eliminar cuenta)
│           ├── admin/              Parámetros, empresas, personas y catálogo
│           ├── auth/               Sesión, modales, códigos, completar perfil y rutas protegidas
│           ├── booking/            Reserva, resumen, confirmación, mis viajes y boleto
│           ├── company/            Resumen, salidas, planes, rutas, flota y personal
│           ├── search/             Inicio, buscador y resultados
│           ├── static/             Acerca de, contacto, términos y 404
│           └── tareas/             Panel global de tareas en segundo plano
└── server/                         API Express
    ├── index.js                    Punto de entrada, CORS, límites y bloqueo de acceso directo
    ├── middleware/                 Validación de JWT, perfil, roles, sesión y límite de peticiones
    ├── models/                     Modelos Sequelize (uno por tabla)
    ├── routes/                     Endpoints agrupados por recurso
    ├── services/                   Búsqueda, viajes, asientos, generación, boleto, reportes y tareas
    ├── lib/                        Correo (Brevo), PDF, teléfono, parámetros, errores y SQL
    ├── scripts/seed.js             Corre en orden los 3 archivos de supabase/
    └── supabase/                   SQL de PostgreSQL: schema.sql, users.sql, catalog.sql
```

---

## 🔐 Variables de entorno

### ⚙️ Server (`server/.env`, a partir de `server/.env.example`)

| Variable | Descripción |
|---|---|
| `PORT` | Puerto local (3001 por defecto, que es al que apunta el proxy del client). |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Conexión a Postgres de Supabase (Session pooler). |
| `DB_SSL` | Ponla en `false` solo si usas una base local sin SSL. |
| `SUPABASE_URL` | URL del proyecto de Supabase. |
| `SUPABASE_SECRET_KEY` | Llave secreta para administrar usuarios. **Solo en el server.** |
| `SUPABASE_JWKS_URL` | Llaves públicas para validar tokens. Normalmente `https://TU-PROYECTO.supabase.co/auth/v1/.well-known/jwks.json`. |
| `CLIENT_ORIGINS` | Dominios del client permitidos, separados por coma y sin `/` final. En local: `http://localhost:3000`. En producción: `https://cdx-reserbus.vercel.app`. |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Envío de correos (códigos, invitaciones, boletos y contacto). |
| `CLIENT_URL` | Opcional. URL del client para los enlaces de los correos. Si no se define, se toma del origen de la petición. |
| `CONTACTO_DESTINO` | Opcional. Correo que recibe el formulario de contacto (por defecto, el remitente de Brevo). |
| `SESION_HORAS` | Opcional. Duración de la sesión de ADMIN y EMPRESA (8 por defecto). |
| `VERIFICACION_SECRETO` | Opcional. Secreto para el HMAC de los códigos de 6 dígitos (por defecto usa `SUPABASE_SECRET_KEY`). |
| `SEED_DESDE`, `SEED_MESES` | Opcionales, solo para el seed. Fijan el primer día de la ventana (`YYYY-MM-DD`) y su duración en meses (por defecto, hoy y 6 meses). |

### 🖥️ Client (`client/.env.local`, a partir de `client/.env.example`)

| Variable | Descripción |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Llave pública de Supabase. |
| `VITE_API_URL` | URL del server en producción. En local se deja vacía. |

---

## 📜 Scripts

| Comando | Dónde | Qué hace |
|---|---|---|
| `npm install` | `server/` o `client/` | Instala las dependencias. |
| `npm start` | `server/` | Levanta la API con nodemon en `localhost:3001`. |
| `npm run seed` | `server/` | Reinicia la base en orden: `schema.sql`, `users.sql` y `catalog.sql`. Se puede repetir. No crea reservas. |
| `npm run seed:empty` | `server/` | Solo el paso 1: deja las tablas vacías. |
| `npm run seed -- schema users` | `server/` | Corre solo los pasos indicados (`schema`, `users`, `catalog`), siempre en su orden. |
| `npm run dev` | `client/` | Servidor de desarrollo de Vite en `localhost:3000`. |
| `npm run build` | `client/` | Revisa tipos y genera el build de producción. |
| `npm run preview` | `client/` | Sirve el build de producción en local. |
