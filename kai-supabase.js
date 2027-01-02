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
  if (activeSection === 'welcome') renderRoomsUI();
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

// Interruptores independientes por sala
window.renderModuleBar = (panel) => {
  const bar = document.getElementById('panelModuleBar');
  const col = COL[panel];
  bar.classList.toggle('hidden', !col);
  if (!col) return;
  bar.innerHTML = salas.length ? '<div class="flex flex-col gap-gutter-sm w-full">' +
    salas.map((s) => `<button type="button" onclick="toggleRoomModule('${s.id}','${col}')"
      class="rounded-full border border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-lg">
      Sala ${s.id}: ${s[col] ? 'Activado' : 'Desactivado'}</button>`).join('') + '</div>'
    : '<span class="font-label text-label-sm">Añade una sala para activar este módulo.</span>';
};

window.toggleRoomModule = async (id, col) => {
  const s = salas.find((x) => x.id === id);
  const { error } = await db.from('salas').update({ [col]: !s[col] }).eq('id', id);
  if (error) return showToast('No se pudo guardar');
  await cargar();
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
  selectedRoomIndex = salas.findIndex((s) => s.id === id);
  renderRoomsUI();
  decir('Sala añadida. Pendiente de aprobación.');
};

window.removeRoom = async (i) => {
  const { error } = await db.from('salas').delete().eq('id', salas[i].id);
  if (error) return showToast('No se pudo eliminar');
  selectedRoomIndex = null;
  await cargar();
  showToast('Sala eliminada');
};

window.saveWelcomeMessage = async () => {
  const s = salas[selectedRoomIndex];
  if (!s) return;
  const welcome = document.getElementById('welcomeMessageInput').value.trim().slice(0, 300) || null;
  const { error } = await db.from('salas').update({ welcome }).eq('id', s.id);
  if (error) return showToast('No se pudo guardar');
  await cargar();
  showToast('Mensaje de bienvenida guardado');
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
