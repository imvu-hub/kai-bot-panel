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
  tip: '1) Pega el ID o enlace de tu sala y toca Añadir sala (máximo 4). 2) Cada sala tiene su propio cuadro. 3) Elige una plantilla o escribe tu mensaje y toca Guardar. 4) Activa o apaga cada función.' });

const caja = 'rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm';
const boton = 'rounded-full border border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm';
const principal = 'rounded-full bg-dark-primary text-dark-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg';
const campo = 'w-full rounded-DEFAULT bg-dark-surface-container-lowest border border-dark-outline-variant text-dark-on-surface';
const titulo = 'font-headline text-headline-md text-dark-on-surface';

panels.rooms = `<div class="flex flex-col gap-gutter-md">
  <h2 class="${titulo}">Tus salas añadidas</h2>
  <div class="${caja}">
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

function tarjeta(s, n) {
  const d = document.createElement('article');
  d.className = caja;
  d.innerHTML = `<h3 class="font-title text-title-md text-dark-on-surface">Sala ${n}: ${s.id}</h3>
    <span class="font-label text-label-sm">${s.aprobada ? 'Activa' : 'Pendiente de aprobación'}</span>
    <div data-mod class="flex flex-wrap gap-gutter-xs"></div>
    <span class="font-label text-label-lg">Editar mensaje de bienvenida</span>
    <div data-pla class="flex flex-wrap gap-gutter-xs"></div>
    <textarea rows="4" maxlength="300" placeholder="Escribe el saludo de esta sala" class="${campo}"></textarea>
    <button type="button" data-ok class="${principal}">Guardar mensaje</button>
    <button type="button" data-del class="${boton}">Quitar sala</button>`;
  const texto = d.querySelector('textarea');
  texto.value = borradores[s.id] ?? s.welcome ?? '';
  texto.oninput = () => { borradores[s.id] = texto.value; };
  const nuevo = (en, t, f) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t, className: boton });
    b.onclick = () => f(b);
    d.querySelector(en).append(b);
    return b;
  };
  for (const [k, t] of Object.entries(NOMBRES)) {
    nuevo('[data-pla]', t, () => { texto.value = welcomeTemplates[k]; texto.oninput(); });
  }
  for (const [col, t] of [['bienvenida', 'Bienvenida'], ['juegos', 'Juegos'], ['comandos', 'Comandos']]) {
    const etiqueta = () => `${t}: ${s[col] ? 'Activado' : 'Apagado'}`;
    nuevo('[data-mod]', etiqueta(), async (b) => {
      const { error } = await db.from('salas').update({ [col]: !s[col] }).eq('id', s.id);
      if (error) return showToast('No se pudo guardar');
      s[col] = !s[col];
      b.textContent = etiqueta();
    });
  }
  d.querySelector('[data-ok]').onclick = async () => {
    const welcome = texto.value.trim() || null;
    const { error } = await db.from('salas').update({ welcome }).eq('id', s.id);
    if (error) return showToast('No se pudo guardar');
    s.welcome = welcome;
    delete borradores[s.id];
    showToast(`Sala ${n}: mensaje guardado`);
  };
  d.querySelector('[data-del]').onclick = async () => {
    if (!confirm(`¿Quitar la Sala ${n} y su ranking?`)) return;
    const { error } = await db.from('salas').delete().eq('id', s.id);
    if (error) return showToast('No se pudo quitar');
    delete borradores[s.id];
    await cargar();
  };
  return d;
}

window.renderRoomsUI = () => {
  const lista = document.getElementById('salasLista');
  if (!lista) return;
  document.getElementById('roomAddBtn').disabled = salas.length >= 4;
  lista.replaceChildren(...salas.map((s, i) => tarjeta(s, i + 1)));
  if (!salas.length) lista.textContent = 'Todavía no has añadido ninguna sala.';
};

const abrir = window.openPanel;
window.openPanel = (id) => { abrir(id); if (id === 'rooms') renderRoomsUI(); };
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
