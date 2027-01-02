import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Clave publica (publishable): es segura en la web.
const db = createClient('https://ugbzjnoqirwcqmnalapy.supabase.co', 'sb_publishable_kYl419CjilrLcxvnvjg_1Q_q6lDP37C');

const COL = { welcome: 'bienvenida', games: 'juegos', commands: 'comandos' };
let sesion = null, salas = [], uid;
const original = window.applyAuthState;
localStorage.removeItem(AUTH_STORAGE_KEY); // borra el acceso de prueba

window.getAuthSession = () => sesion &&
  { provider: sesion.user.app_metadata.provider, name: sesion.user.id };

window.signInWithProvider = async (provider) => {
  const { error } = await db.auth.signInWithOAuth({ provider,
    options: { redirectTo: location.origin + location.pathname } });
  if (error) showToast('No se pudo iniciar sesión');
};
window.signOutUser = () => db.auth.signOut();

window.loadRooms = () => salas.map((s) => ({ name: s.id, welcomeMessage: s.welcome || '' }));
window.loadModules = () => Object.fromEntries(Object.entries(COL).map(
  ([k, c]) => [k, !salas.length || salas.some((s) => s[c])]));

function pintar() {
  if (activeSection === 'rooms') renderRoomsUI();
  if (activeSection) renderModuleBar(activeSection);
  renderNavigation();
  renderActiveRoomSummary();
}

async function cargar() {
  const { data, error } = await db.from('salas').select('*').order('id');
  if (error) return showToast('No se pudieron cargar las salas');
  salas = data;
  pintar();
}

// Sin botones de acceso dentro del panel
document.getElementById('authConnectBar').classList.add('!hidden');
// Los interruptores ahora están dentro de cada sala
window.renderModuleBar = () => document.getElementById('panelModuleBar').classList.add('hidden');

sectionsMeta.splice(1, 0, { id: 'rooms', label: 'Tus salas', icon: 'meeting_room',
  tip: 'Añade tu sala (máximo 4) y tócala. Dentro verás Bienvenida, Juegos y Comandos: toca uno para editarlo o apagarlo.' });

const caja = 'rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm';
const boton = 'rounded-full border border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm';
const principal = 'rounded-full bg-dark-primary text-dark-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg';
const campo = 'w-full rounded-DEFAULT bg-dark-surface-container-lowest border border-dark-outline-variant text-dark-on-surface';
const titulo = 'font-headline text-headline-md text-dark-on-surface';

panels.rooms = `<div class="flex flex-col gap-gutter-md">
  <h2 class="${titulo}">Tus salas</h2>
  <div id="salaForm" class="${caja}">
    <input id="roomInput" placeholder="ID o enlace de tu sala" class="${campo}">
    <button id="roomAddBtn" type="button" onclick="checkRoom()" class="${principal}">Añadir sala</button>
    <p id="roomMessage" class="font-label text-label-sm"></p>
  </div>
  <div id="salasLista" class="flex flex-col gap-gutter-md"></div>
</div>`;

panels.welcome = `<div class="flex flex-col gap-gutter-md">
  <h2 class="${titulo}">Bienvenida</h2>
  <p>Agrega a KAI BOT como amigo y luego configura tus salas.</p>
  <a href="${botProfile}" target="_blank" rel="noopener" class="${principal} text-center">Agregar como amigo al bot</a>
  <button type="button" onclick="openPanel('rooms')" class="${boton}">Ir a Tus salas</button>
</div>`;

const borradores = {};
const NOMBRES = { chill: 'Sala chill', games: 'Sala de juegos', night: 'Ambiente nocturno' };
const FUNCIONES = { bienvenida: ['Bienvenida', 'waving_hand'], juegos: ['Juegos', 'sports_esports'], comandos: ['Comandos', 'terminal'] };
const JUEGOS = '!botella !trivia !adivinanza !dados !quien !numero !suerte !ranking !emoji !ship !ruleta !duelo';
let abierta = null, apartado = null;

function el(tag, clase = '', texto = '') {
  return Object.assign(document.createElement(tag), { className: clase, textContent: texto });
}
function btn(texto, clase, f) {
  const b = el('button', clase, texto);
  b.type = 'button';
  b.onclick = f;
  return b;
}
const ir = (sala, parte = null) => { abierta = sala; apartado = parte; renderRoomsUI(); };

function editor(sala) {
  const [nombre] = FUNCIONES[apartado];
  const d = el('div', caja);
  d.append(
    btn('← Volver a la sala', boton, () => ir(sala.id)),
    el('h3', titulo, nombre),
    btn('', `kai-sw ${sala[apartado] ? 'on' : 'off'}`, async () => {
      const valor = !sala[apartado];
      const { error } = await db.from('salas').update({ [apartado]: valor }).eq('id', sala.id);
      if (error) return showToast('No se pudo guardar');
      sala[apartado] = valor;
      renderRoomsUI();
    }));
  const sw = d.querySelector('.kai-sw');
  sw.setAttribute('aria-pressed', sala[apartado]);
  sw.append(el('span', '', sala[apartado] ? 'ACTIVADO' : 'DESACTIVADO'), el('i'));
  d.append(el('p', 'font-label text-label-sm', sala[apartado] ? 'Toca el interruptor para apagarlo.' : 'El bot no usará esta función. Toca para activarla.'));
  if (apartado === 'juegos') d.append(el('p', 'font-code text-code-md', JUEGOS));
  if (apartado === 'comandos') d.append(el('p', '', '!help muestra la lista de comandos activos en esta sala.'));
  if (apartado !== 'bienvenida') return d;

  const texto = el('textarea', campo);
  Object.assign(texto, { rows: 4, maxLength: 300, placeholder: 'Escribe el saludo de esta sala. {nombre} pone el nombre de quien entra.' });
  texto.value = borradores[sala.id] ?? sala.welcome ?? '';
  texto.oninput = () => { borradores[sala.id] = texto.value; };
  const plantillas = el('div', 'flex flex-wrap gap-gutter-xs');
  for (const [k, t] of Object.entries(NOMBRES)) {
    plantillas.append(btn(t, boton, () => { texto.value = welcomeTemplates[k]; texto.oninput(); }));
  }
  d.append(plantillas, texto, btn('Guardar mensaje', principal, async () => {
    const welcome = texto.value.trim() || null;
    const { error } = await db.from('salas').update({ welcome }).eq('id', sala.id);
    if (error) return showToast('No se pudo guardar');
    sala.welcome = welcome;
    delete borradores[sala.id];
    showToast('Mensaje guardado');
  }));
  return d;
}

function vistaSala(sala) {
  const d = el('div', 'flex flex-col gap-gutter-md');
  const rejilla = el('div', 'grid grid-cols-3 gap-gutter-sm');
  for (const [col, [nombre, icono]] of Object.entries(FUNCIONES)) {
    const b = btn('', 'kai-tile relative rounded-lg bg-dark-surface-container-high border border-dark-outline-variant py-gutter-lg flex flex-col items-center gap-gutter-xs', () => sala.bot_dentro ? ir(sala.id, col) : showToast('Primero el bot debe estar dentro de la sala'));
    if (!sala.bot_dentro) b.style.opacity = '.45';
    b.append(
      el('span', `kai-chip ${sala[col] ? 'on' : 'off'}`, sala[col] ? 'ON' : 'OFF'),
      el('span', 'material-symbols-outlined text-headline-md', icono),
      el('span', 'font-label text-label-sm', nombre));
    rejilla.append(b);
  }
  d.append(
    btn('← Mis salas', boton, () => ir(null)),
    el('h3', titulo, `Sala ${sala.id}`),
    el('p', 'font-label text-label-sm', sala.aprobada ? 'Activa' : 'Pendiente de aprobación'),
    el('p', 'font-label text-label-lg', sala.bot_dentro ? '🟢 El bot está en tu sala'
      : sala.orden ? '🟡 Esperando al bot…' : '🔴 El bot no está en la sala'),
    btn('Entrar bot', principal, () => ordenar(sala, 'entrar')),
    btn('Reiniciar bot', boton, () => ordenar(sala, 'reiniciar')),
    btn('Actualizar estado', boton, () => cargar()),
    rejilla,
    btn('Quitar sala', boton, async () => {
      if (!confirm('¿Quitar esta sala y su ranking?')) return;
      const { error } = await db.from('salas').delete().eq('id', sala.id);
      if (error) return showToast('No se pudo quitar');
      delete borradores[sala.id];
      abierta = null;
      await cargar();
    }));
  return d;
}

async function ordenar(sala, orden) {
  const { error } = await db.from('salas')
    .update({ orden, orden_en: new Date().toISOString() }).eq('id', sala.id);
  if (error) return showToast('No se pudo enviar la orden');
  showToast('Orden guardada. El bot la hará cuando esté conectado.');
  await cargar();
}

window.renderRoomsUI = () => {
  const lista = document.getElementById('salasLista');
  if (!lista) return;
  const sala = salas.find((x) => x.id === abierta);
  document.getElementById('salaForm').classList.toggle('!hidden', !!sala);
  document.getElementById('roomAddBtn').disabled = salas.length >= 4;
  if (sala) return lista.replaceChildren(apartado ? editor(sala) : vistaSala(sala));
  lista.replaceChildren(...salas.map((x, i) =>
    btn(`Sala ${i + 1}: ${x.id}  ›`, `${caja} text-left font-title text-title-md`, () => ir(x.id))));
  if (!salas.length) lista.textContent = 'No tienes salas agregadas, agrega una o más usando el enlace de tu sala.';
};

// "Abrir panel" lleva directo a las salas
const entrarPanel = window.start;
window.start = () => { entrarPanel(); if (sesion) openPanel('rooms'); };

const abrir = window.openPanel;
window.openPanel = (id) => { abrir(id); if (id === 'rooms') { ir(null); if (sesion) cargar(); } };
const resumen = window.renderActiveRoomSummary;
window.renderActiveRoomSummary = () => {
  resumen();
  const b = document.querySelector('#activeRoomSummary button');
  if (b) b.onclick = () => openPanel('rooms');
};

window.checkRoom = async () => {
  const input = document.getElementById('roomInput');
  const decir = (t) => { document.getElementById('roomMessage').textContent = t; showToast(t); };
  const id = input.value.match(/\d+-\d+/)?.[0];
  if (!id) return decir('Pega el ID de la sala, por ejemplo 12345-67');
  if (salas.some((s) => s.id === id)) return decir('Ya tienes esta sala');
  const { error } = await db.from('salas').insert({ id });
  if (error?.code === '23505') return decir('Esta sala ya está añadida por otro usuario');
  if (error?.message.includes('MAX_SALAS')) return decir('Máximo 4 salas');
  if (error) return decir('No se pudo añadir la sala');
  input.value = '';
  await cargar();
  ir(id);
  decir('Sala añadida. Pendiente de aprobación.');
};

db.auth.onAuthStateChange((_e, nueva) => setTimeout(() => {
  sesion = nueva;
  const id = nueva?.user.id ?? null;
  if (id === uid) return; // no salta al inicio al renovar la sesión
  uid = id;
  salas = [];
  selectedRoomIndex = null;
  activeSection = null;
  original();
  document.getElementById('authStatusText').textContent =
    id ? 'Sesión iniciada. Tus salas se guardan en la nube.' : 'Inicia sesión para continuar.';
  if (id) cargar(); else pintar();
}));

// Decoración
document.head.append(Object.assign(document.createElement('style'), { textContent: `
body{background:#150a14!important}
body>div{background:radial-gradient(circle at 0 0,#5a1737 0,transparent 45%),radial-gradient(circle at 100% 35%,#33206b 0,transparent 45%),radial-gradient(circle at 20% 100%,#4a1230 0,transparent 40%),#150a14!important}
header{background:rgba(25,10,20,.75)!important;box-shadow:0 4px 24px #ff386433}
footer{background:transparent!important}
#workspace .bg-dark-surface-container,#workspace .bg-dark-surface-container-low,#workspace .bg-dark-surface-container-high,#home article,#authGate .rounded-lg{background-image:linear-gradient(150deg,#3a1d30,#221329)!important;border-color:#ff8fb033!important;border-radius:22px!important;box-shadow:0 10px 28px #0006}
#workspace h2,#workspace h3,#home h1{text-shadow:0 0 18px #ff386488}
button,a.rounded-full{transition:transform .15s,box-shadow .15s}
button:active,a.rounded-full:active{transform:scale(.96)}
.bg-dark-primary{background-image:linear-gradient(90deg,#ff5c8a,#ffb2b9)!important;box-shadow:0 6px 20px #ff386455}
#tileGrid>button,.kai-tile{background-image:linear-gradient(160deg,#4a2140,#26142f)!important;border:1px solid #ff8fb055!important;border-radius:22px!important;box-shadow:0 8px 22px #0007}
#tileGrid .material-symbols-outlined,.kai-tile .material-symbols-outlined{color:#ffb2c8;text-shadow:0 0 14px #ff3864}
img[alt*="ascota"]{border-radius:50%!important;box-shadow:0 0 0 3px #ff5c8a,0 0 28px #ff386499!important}
input,textarea,select{border-radius:16px!important}
input:focus,textarea:focus{box-shadow:0 0 0 3px #ff5c8a66!important}
.kai-chip{font:700 11px sans-serif;padding:2px 10px;border-radius:20px}
.kai-chip.on{background:#3ddc84;color:#04240f}
.kai-chip.off{background:#ff4d5e;color:#fff}
.kai-sw{display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 14px 12px 22px;border-radius:50px;font:800 20px sans-serif;letter-spacing:1px;border:2px solid}
.kai-sw i{position:relative;width:74px;height:40px;border-radius:40px}
.kai-sw i:after{content:'';position:absolute;top:4px;left:4px;width:32px;height:32px;border-radius:50%;background:#fff;transition:left .2s}
.kai-sw.on{color:#6dffac;border-color:#3ddc84;background:#0f3b27;box-shadow:0 0 22px #3ddc8466}
.kai-sw.on i{background:#3ddc84}
.kai-sw.on i:after{left:38px}
.kai-sw.off{color:#ff8a95;border-color:#ff4d5e;background:#3d1119}
.kai-sw.off i{background:#ff4d5e}
` }));
