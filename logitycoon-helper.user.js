// ==UserScript==
// @name         LogiTycoon Helper
// @namespace    kike.logitycoon
// @version      1.11
// @description  Atajos de teclado, rentabilidad de viajes, rondas del almacén, repostaje, flota, personal y avisos para LogiTycoon
// @match        https://www.logitycoon.com/eu1/index.php*
// @homepageURL  https://github.com/enriquepoler/logitycoon-helper
// @updateURL    https://raw.githubusercontent.com/enriquepoler/logitycoon-helper/main/logitycoon-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/enriquepoler/logitycoon-helper/main/logitycoon-helper.user.js
// @grant        GM_setClipboard
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_notification
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // ÍNDICE (cada bloque empieza con «#####»):
  //   1. BASE: ajustes, utilidades, peticiones al juego, panel, avisos
  //   2. DATOS COMPARTIDOS: flota, neumáticos, contratos, gastos, combustible, edificios, llegadas
  //   3. VIAJES: rentabilidad, selección y rutas
  //   4. ALMACÉN: la vuelta desde la lista
  //   5. CARGA: atajos en la página de cada carga
  //   6. COMBUSTIBLE: estación de servicio y refinerías
  //   7. GARAJE Y COMPRAS: concesionario, fichas, neumáticos
  //   8. PERSONAL: licencias, traslados, jubilaciones, contratar
  //   9. EMPRESA: contratos, edificios, inicio
  //   10. ARRANQUE: qué se hace en cada página

  // Almacenamiento propio de Tampermonkey (el localStorage de la página no es accesible desde el script)
  const store = {
    get: (k, d) => {
      try { return typeof GM_getValue === 'function' ? GM_getValue('lth.' + k, d) : JSON.parse(localStorage.getItem('lth.' + k)) ?? d; } catch { return d; }
    },
    set: (k, v) => {
      try { if (typeof GM_setValue === 'function') GM_setValue('lth.' + k, v); else localStorage.setItem('lth.' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ }
    },
  };

  // ##################### 1. BASE: ajustes, utilidades, peticiones al juego, panel, avisos #####################

  // ===== 1.1 Catálogos de la tienda (precios del 02/12/2026) =====
  // depDia / depPct: depreciación medida cuando hay dato; el resto, estimada.
  const CABINAS = {
    '29': { precio: 79250, depDia: 298, kmPorLitro: 2.33, deposito: 850, cv: 390, kmh: 90 },
    '27': { precio: 62692, depDia: 236, kmPorLitro: 2.25, deposito: 600, cv: 360, kmh: 90 },
    '9': { precio: 87000, depDia: 327, kmPorLitro: 2.36, deposito: 900, cv: 360, kmh: 90 },
    '6': { precio: 56436, depDia: 212, kmPorLitro: 2.17, deposito: 700, cv: 600, kmh: 85 },
    '23': { precio: 42688, depDia: 160, kmPorLitro: 2.0, deposito: 600, cv: 450, kmh: 83 },
    '15': { precio: 385000, depDia: 1448, kmPorLitro: 3.52, deposito: 1150, cv: 340, kmh: 100 },
  };
  // pagoFijo/pagoKm: media de dos listas de viajes de España (01/12 y 02/12)
  const REMOLQUES = {
    'Básico': { precio: 19239, depPct: 0.0082, licencia: 0, cv: 200, pagoFijo: 1563, pagoKm: 3.28 },
    'Contenedor': { precio: 42500, depPct: 0.0053, licencia: 390, cv: 240, pagoFijo: 1631, pagoKm: 3.55 },
    'Volquete': { precio: 71000, depPct: 0.0045, licencia: 780, cv: 300, pagoFijo: 1682, pagoKm: 3.65 },
    'Refrigerado': { precio: 99750, depPct: 0.0040, licencia: 1170, cv: 300, pagoFijo: 1873, pagoKm: 3.62 },
    'Líquido': { precio: 177500, depPct: 0.0040, licencia: 1560, cv: 300, pagoFijo: 1803, pagoKm: 4.05 },
    'Bajo': { precio: 425000, depPct: 0.0040, licencia: 2335, cv: 400, pagoFijo: 1963, pagoKm: 4.24 },
    'Químico': { precio: 728750, depPct: 0.0040, licencia: 3110, cv: 400, pagoFijo: 2080, pagoKm: 4.66 },
    'Radioactivo': { precio: 1375000, depPct: 0.0040, licencia: 4280, cv: 500, pagoFijo: 2398, pagoKm: 4.93 },
    'Pesado': { precio: 2000000, depPct: 0.0040, licencia: 5445, cv: 600, pagoFijo: 2624, pagoKm: 5.30 },
  };

  // ===== 1.2 Ajustes que puedes cambiar (desde «⚙ Ajustes» en el panel; no hace falta tocar el código) =====
  const AJUSTES_DEFECTO = {
    cabina: '29',                 // cabina estándar de la flota
    remolque: 'Refrigerado',      // remolque estándar de la flota
    licenciaObjetivo: 'Refrigerado',
    premium: false,               // premium «Asignar todo»
    premiumTiempos: false,        // premium «tiempos un 75 % más cortos»
    modoViajes: 'meVoy',          // 'sesion' = usa tu vuelta medida · 'meVoy' = usa minutosRonda
    minutosRonda: 0,              // lo que tardas en dar la vuelta a la flota (0 = no contar)
    ordenViajes: 'mejorAbajo',
    fuentePorDefecto: 'c',        // c corporación · p público · t tanque
    combustibleEurL: 0,           // lo que pagas por litro (0 = gratis de la corporación)
    viajesPorDia: 7,              // viajes por camión al día, para estimaciones
    kmPorDia: 2350,               // km por camión al día, para el aviso de renovación
    edadJubilacion: 65,           // edad a la que se jubilan los empleados (aviso de jubilaciones)
    paisesCombustible: 'auto',    // países cuyo depósito de la corporación se vigila (separados por comas) · «auto» = donde están tus camiones
    ciudadSede: 'Valencia',       // ciudad de la sede (los camiones nuevos se entregan allí)
    dormirBajoPct: 70,            // mandar a dormir a los camioneros parados por debajo de este % (0 = no)
    modoLista: true,              // hacer la vuelta desde el Almacén, sin abrir cada carga
    vueltaEscalonada: true,       // en la lista: cada carga avanza en cuanto puede (conducir nada más cargar), sin ir por bloques
    viajesDesdeAlmacen: true,     // en la lista del Almacén, coger el mejor viaje para las ciudades con camiones libres
    contarLlegando: false,        // al coger desde el Almacén, contar también los camiones que vienen de camino
    elegirViajeSolo: true,        // en Viajes: al llenarse una ciudad, marcar solo el mejor viaje de la siguiente con hueco
    repostarAntesDeDescargar: true, // sin el modo lista: al ir a empezar a descargar, si hay camiones por repostar, ir antes a la Estación de servicio
    repostarAlTerminar: true,     // modo lista: al llegar una carga (al ir a descargar), repostar ese camión (corporación) si va bajo
    repostarBajoPct: 60,          // … si lleva menos de este % del depósito
    transporteCombustible: 'inmediata', // refinería → estación: 'defecto' (3 h), 'rapida' (45 min) o 'inmediata'
    refineriaOtroPais: false,     // si su estación está llena, ¿proponer llevarlo a otro país (+2.700 €)?
    crudoMaxEurL: 0,              // rellenar refinerías: saltar países con el crudo por encima de este precio (0 = sin límite)
    colchonDias: 2,               // Inicio: días de gastos fijos que quieres guardar antes de comprar camiones
    rondaEncadenada: false,       // al acabar las cargas, seguir a Almacén/Estación y de la Estación a Viajes
    avisoLlegada: true,           // notificación (y sonido) cuando llegan los camiones que van conduciendo
    sonidoLlegada: true,          // sonido con el aviso de llegada
    costeRenovarExtra: 0,         // € que vale tu tiempo por renovar cada camión
    neumAlDescargar: true,        // modo lista: al descargar, mirar los neumáticos del camión y cambiarlos si van mal
    neumCambiarPct: 30,           // … cambiarlos si están por debajo de este %
    venderGastados: true,         // al montar un juego, vender los de la reserva por debajo del 20 %
    avisoHuerfanas: true,         // Almacén: avisar de cargas aceptadas sin camión en su ciudad ni de camino
  };
  // La ventana de Ajustes, por secciones. Cada campo: k clave · t tipo (check, select, number, pct, text) ·
  // l etiqueta · d explicación corta · u unidad · o opciones [valor, texto] · si: solo tiene sentido si ese ajuste está activo
  const SECCIONES_AJUSTES = [
    { i: '🚛', t: 'Tu flota', d: 'Lo que usas de normal: con esto se calculan viajes, compras y licencias', c: [
      { k: 'remolque', t: 'select', l: 'Remolque estándar', o: () => Object.keys(REMOLQUES).map((x) => [x, x]) },
      { k: 'cabina', t: 'select', l: 'Cabina estándar', o: () => Object.keys(CABINAS).map((x) => [x, `Cabina ${x}`]) },
      { k: 'licenciaObjetivo', t: 'select', l: 'Licencia objetivo de los camioneros', o: () => Object.keys(REMOLQUES).slice(1).map((x) => [x, x]) },
      { k: 'ciudadSede', t: 'text', l: 'Ciudad de la sede', d: 'Ruta a casa y ciudad por defecto al contratar' },
    ] },
    { i: '⭐', t: 'Premium', d: 'Lo que tienes contratado en el juego', c: [
      { k: 'premiumTiempos', t: 'check', l: 'Tiempos −75 %', d: 'Cargar, descargar y conducir 4× más rápido' },
      { k: 'premium', t: 'check', l: '«Asignar todo»' },
    ] },
    { i: '📦', t: 'Vuelta desde el Almacén', d: 'Cómo hace el Espacio la vuelta por las cargas', c: [
      { k: 'modoLista', t: 'check', l: 'Hacer la vuelta desde la lista', d: 'Cada Espacio hace la acción de la siguiente carga sin abrirla' },
      { k: 'vueltaEscalonada', t: 'check', l: 'Escalonada', d: 'Cada carga avanza en cuanto puede, sin ir por bloques', si: 'modoLista' },
      { k: 'viajesDesdeAlmacen', t: 'check', l: 'Coger viajes desde el Almacén', d: 'Para las ciudades con camión y remolque libres (P lo pausa)', si: 'modoLista' },
      { k: 'contarLlegando', t: 'check', l: '…contando los que vienen de camino', d: 'Coge antes, pero con más riesgo de que sobren cargas', si: 'viajesDesdeAlmacen' },
      { k: 'dormirBajoPct', t: 'pct', l: 'Mandar a dormir camioneros por debajo de', d: '0 = nunca' },
      { k: 'rondaEncadenada', t: 'check', l: 'Al acabar, seguir a Estación y Viajes', d: 'Con Espacio: Almacén → Estación de servicio → Viajes' },
      { k: 'avisoHuerfanas', t: 'check', l: 'Avisar de cargas sin camión', d: 'Aceptadas en ciudades sin camión libre ni de camino, con botón para llevarlos', si: 'modoLista' },
    ] },
    { i: '⛽', t: 'Combustible', d: 'Repostar camiones y lo que te cuesta', c: [
      { k: 'repostarBajoPct', t: 'pct', l: 'Repostar camiones por debajo de', d: 'Vale para la Estación de servicio y para el repostaje automático. 99 = llenar siempre' },
      { k: 'repostarAlTerminar', t: 'check', l: 'Repostar cada camión al descargar', d: 'En la vuelta desde la lista, justo antes de descargar', si: 'modoLista' },
      { k: 'repostarAntesDeDescargar', t: 'check', l: 'Ir a la Estación antes de descargar', d: 'Solo sin el modo lista', si: (a) => !a.modoLista },
      { k: 'fuentePorDefecto', t: 'select', l: 'Combustible con Espacio en la Estación', o: () => [['c', 'Corporación'], ['p', 'Público'], ['t', 'Tanque']] },
      { k: 'combustibleEurL', t: 'number', l: 'Lo que pagas por litro', u: '€/L', d: '0 = gratis (corporación)', step: 0.01 },
      { k: 'paisesCombustible', t: 'text', l: 'Países a vigilar', d: '«auto» = donde están tus camiones; o separados por comas' },
    ] },
    { i: '🛞', t: 'Neumáticos', d: 'Que ningún camión se quede parado por neumáticos', c: [
      { k: 'neumAlDescargar', t: 'check', l: 'Revisarlos al descargar', d: 'Se cambian mientras descarga si van bajos o no son de la temporada', si: 'modoLista' },
      { k: 'neumCambiarPct', t: 'pct', l: 'Cambiar si están por debajo de', si: 'neumAlDescargar' },
      { k: 'venderGastados', t: 'check', l: 'Vender los gastados de la reserva al montar uno', d: 'Los que estén por debajo del 20 % (se cobra su valor)' },
    ] },
    { i: '🏭', t: 'Refinerías', c: [
      { k: 'transporteCombustible', t: 'select', l: 'Transporte refinería → estación', o: () => [['inmediata', 'Inmediato'], ['rapida', 'Rápido (45 min)'], ['defecto', 'Normal (3 h)']] },
      { k: 'crudoMaxEurL', t: 'number', l: 'Precio máximo del crudo', u: '€/L', d: '0 = sin límite', step: 0.01 },
      { k: 'refineriaOtroPais', t: 'check', l: 'Llevarlo a otro país si su estación está llena', d: '+2.700 € por envío' },
    ] },
    { i: '🗺️', t: 'Viajes', d: 'Cómo se ordenan y eligen los viajes', c: [
      { k: 'ordenViajes', t: 'select', l: 'Orden de la lista', o: () => [['mejorAbajo', 'Mejor abajo'], ['mejorArriba', 'Mejor arriba'], ['original', 'Como viene']] },
      { k: 'elegirViajeSolo', t: 'check', l: 'Marcar solo el mejor de la siguiente ciudad', d: 'Al llenarse una ciudad' },
      { k: 'modoViajes', t: 'select', l: 'Rentabilidad por minuto según', o: () => [['meVoy', 'Los minutos que pongo'], ['sesion', 'Mi vuelta medida']] },
      { k: 'minutosRonda', t: 'number', l: 'Minutos por vuelta a la flota', u: 'min', d: '0 = no contar', si: (a) => a.modoViajes === 'meVoy' },
      { k: 'viajesPorDia', t: 'number', l: 'Viajes por camión al día', d: 'Para las estimaciones' },
    ] },
    { i: '🔔', t: 'Avisos', c: [
      { k: 'avisoLlegada', t: 'check', l: 'Avisar cuando lleguen los camiones' },
      { k: 'sonidoLlegada', t: 'check', l: 'Con sonido', si: 'avisoLlegada' },
    ] },
    { i: '💶', t: 'Empresa y compras', c: [
      { k: 'colchonDias', t: 'number', l: 'Gastos fijos a guardar antes de comprar', u: 'días' },
      { k: 'kmPorDia', t: 'number', l: 'Km por camión al día', u: 'km', d: 'Para el aviso de renovación' },
      { k: 'costeRenovarExtra', t: 'number', l: 'Lo que vale tu tiempo por renovar un camión', u: '€' },
      { k: 'edadJubilacion', t: 'number', l: 'Edad de jubilación', u: 'años' },
    ] },
  ];
  const AJ = { ...AJUSTES_DEFECTO, ...store.get('ajustes', {}) };
  if (!CABINAS[AJ.cabina]) AJ.cabina = AJUSTES_DEFECTO.cabina;
  if (!REMOLQUES[AJ.remolque]) AJ.remolque = AJUSTES_DEFECTO.remolque;

  // ===== 1.3 Ajustes técnicos (calibraciones medidas; normalmente no hace falta tocarlos) =====
  const TECNICO = {
    // Mantenimiento cabina + remolque por km según la edad: base + porAño × años de juego.
    // Medido: ~0,47 €/km con vehículos nuevos y ~0,83 €/km a los 4 años. La edad media se guarda al abrir el garaje.
    mantBaseKm: 0.47,
    mantPorAnioKm: 0.09,
    camioneroEurKm: 0.05,         // camionero de 3.890 €
    fijoPorViaje: 60,             // almacén (2 × 5 €) + gerente (50 €)
    // Tiempo real que el camión está ocupado (medido el 01/12/2026 con navegador montado):
    // carga 54 s + descarga 54 s + conducción 0,8127 s/km. La facturación (unos 4 min) no bloquea el camión.
    minutosFijos: 1.8,
    minutosPorKm: 0.013545,
    premiumReduceConduccion: true, // si el premium de tiempos no acorta la conducción, pon false
    resaltarTop: 3,
    estadosPendientes: ['Aceptado', 'Cargado', 'Llegado', 'Descargado'],
    ordenFases: ['Descargado', 'Llegado', 'Cargado', 'Aceptado'], // al acabar un bloque: la más avanzada primero (libera camiones y remolques)
    // Ampliar flota
    seguroDia: 800,               // seguro Extra por camión + remolque
    accesorios: 10000,            // navegación 6.000 + bloqueo 4.000
    empleado: 3890,               // camionero, empleado de almacén o gerente
    kmViajeTipico: 320,
  };

  // Todo junto: lo que leen el resto de funciones
  const CAB = CABINAS[AJ.cabina];
  const REM = REMOLQUES[AJ.remolque];
  const CFG = {
    ...TECNICO,
    ...AJ,
    kmPorLitro: CAB.kmPorLitro,
    precioCabina: CAB.precio,
    precioRemolque: REM.precio,
    depCabinaPct: CAB.depDia / CAB.precio,
    depRemolquePct: REM.depPct,
    factorAcciones: AJ.premiumTiempos ? 0.25 : 1,
    factorConduccion: AJ.premiumTiempos && TECNICO.premiumReduceConduccion ? 0.25 : 1,
  };

  // ===== 1.4 Utilidades =====
  const num = (s) => {
    const m = String(s ?? '').replace(/\./g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  };
  const fmt = (n) => (isFinite(n) ? Math.round(n).toLocaleString('es-ES') : '');
  const hoy = () => new Date().toISOString().slice(0, 10);
  const pagina = new URLSearchParams(location.search).get('a') || 'home';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window; // la ventana real del juego
  // El juego cambia de página por dentro (loadPage: carga el contenido y cambia la dirección con pushState),
  // sin recargar, y el script se quedaría con la página anterior. Si cambia de página, se recarga entera para
  // que el script arranque en la nueva. Las pestañas de Edificios de la corporación ya se siguen por dentro.
  const clavePagina = (url) => {
    const q = new URL(url, location.href).searchParams;
    const a = q.get('a') || 'home';
    return a === 'concernbuildings' ? a : `${a}|${q.get('n') || ''}|${q.get('t') || ''}|${q.get('type') || ''}`;
  };
  const claveInicial = clavePagina(location.href);
  const vigilarCambioDePagina = () => {
    if (clavePagina(location.href) !== claveInicial) location.reload();
  };
  try {
    const hist = W.history;
    const push = hist.pushState;
    hist.pushState = function (...args) { const r = push.apply(this, args); setTimeout(vigilarCambioDePagina, 0); return r; };
    W.addEventListener('popstate', () => setTimeout(vigilarCambioDePagina, 0));
  } catch (e) { console.error('[LTH]', e); }
  function panel() {
    let p = document.getElementById('lth-panel');
    if (p) return p;
    p = document.createElement('div');
    p.id = 'lth-panel';
    // Con mucha información el panel no pasa de la altura de la ventana: se desplaza por dentro (rueda del ratón)
    p.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;display:flex;flex-direction:column;gap:6px;max-width:320px;' +
      'max-height:calc(100vh - 32px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;' +
      'background:#111827;color:#e5e7eb;padding:10px 12px;border-radius:10px;font:13px/1.45 system-ui,sans-serif;' +
      'box-shadow:0 6px 20px rgba(0,0,0,.35);border:1px solid #374151';
    // Estilos del panel: teclas en amarillo, verde = ganar/bien, rojo = falta/aviso, gris = detalle
    const css = document.createElement('style');
    css.textContent = `
      #lth-panel .lth-nota { font-size:12.5px; border-top:1px solid #374151; padding-top:6px; }
      #lth-panel .lth-nota b { color:#fde68a; }
      #lth-panel .lth-ok { color:#4ade80; font-weight:600; }
      #lth-panel .lth-mal { color:#f87171; font-weight:600; }
      #lth-panel .lth-dim { color:#9ca3af; font-size:11.5px; }
      #lth-panel .lth-cifra { font-size:15px; font-weight:700; color:#4ade80; }
      #lth-panel button { font:12.5px system-ui,sans-serif; }
      #lth-panel button.lth-sec { background:#374151 !important; }
      #lth-panel::-webkit-scrollbar { width:6px; } #lth-panel::-webkit-scrollbar-thumb { background:#4b5563; border-radius:3px; }`;
    document.head.appendChild(css);
    const cab = document.createElement('div');
    // La cabecera (título, Atajos, Ajustes) queda fija arriba al desplazar
    cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;position:sticky;top:-10px;background:#111827;padding:4px 0;z-index:1';
    const t = document.createElement('b');
    t.textContent = 'LogiTycoon Helper';
    t.style.cursor = 'pointer';
    t.title = 'Plegar / desplegar (tecla H)';
    t.id = 'lth-titulo';
    const plegar = (si) => {
      [...p.children].slice(1).forEach((c) => { c.style.display = si ? 'none' : ''; });
      store.set('panelPlegado', si);
      t.textContent = si ? resumenPlegado() : '▾ LogiTycoon Helper';
    };
    // Plegado: al pasar el ratón por encima se despliega mientras esté encima
    p.addEventListener('mouseenter', () => { if (store.get('panelPlegado', false)) [...p.children].slice(1).forEach((c) => { c.style.display = ''; }); });
    p.addEventListener('mouseleave', () => { if (store.get('panelPlegado', false)) [...p.children].slice(1).forEach((c) => { c.style.display = 'none'; }); });
    let arrastrado = false;
    t.onclick = () => { if (!arrastrado) plegar(!store.get('panelPlegado', false)); };
    // Arrastrar el panel por la cabecera; cada navegador recuerda dónde lo dejaste (doble clic en la cabecera: vuelve a su sitio)
    const colocar = (pos) => {
      if (!pos) { Object.assign(p.style, { left: '', top: '', right: '16px', bottom: '16px' }); return; }
      const x = Math.max(0, Math.min(pos.x, innerWidth - 120)), y = Math.max(0, Math.min(pos.y, innerHeight - 40));
      Object.assign(p.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
    };
    colocar(store.get('panelPos', null));
    cab.style.cursor = 'move';
    cab.title = 'Arrastra para mover el panel · doble clic: volver a la esquina';
    cab.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || (e.target.tagName === 'SPAN' && e.target.style.cursor === 'pointer')) return; // «? Atajos», «⚙ Ajustes»
      const r = p.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY;
      arrastrado = false;
      const mover = (ev) => {
        if (!arrastrado && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 5) return;
        arrastrado = true;
        colocar({ x: ev.clientX - dx, y: ev.clientY - dy });
      };
      const soltar = () => {
        document.removeEventListener('mousemove', mover); document.removeEventListener('mouseup', soltar);
        if (arrastrado) store.set('panelPos', { x: parseInt(p.style.left, 10), y: parseInt(p.style.top, 10) });
        setTimeout(() => { arrastrado = false; }, 0);
      };
      document.addEventListener('mousemove', mover); document.addEventListener('mouseup', soltar);
      e.preventDefault();
    });
    cab.addEventListener('dblclick', (e) => { if (e.target === t) return; store.set('panelPos', null); colocar(null); });
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'h' || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) ||
        e.target.isContentEditable) return;
      plegar(!store.get('panelPlegado', false));
    });
    // Lo que se añada al panel después respeta el estado plegado
    t.textContent = store.get('panelPlegado', false) ? resumenPlegado() : '▾ LogiTycoon Helper';
    new MutationObserver(() => { if (store.get('panelPlegado', false)) [...p.children].slice(1).forEach((c) => { c.style.display = 'none'; }); })
      .observe(p, { childList: true });
    const engranaje = document.createElement('span');
    engranaje.textContent = '⚙ Ajustes';
    engranaje.style.cssText = 'cursor:pointer;font-size:12px;color:#93c5fd';
    engranaje.onclick = abrirAjustes;
    // Versión instalada (la de la cabecera @version), para comparar con la del doc en cada PC
    const version = document.createElement('span');
    version.textContent = 'v' + ((typeof GM_info !== 'undefined' && GM_info.script?.version) || '?');
    version.title = 'Versión del script instalada (compárala con la del Anexo F del doc)';
    version.style.cssText = 'font-size:11px;color:#9ca3af;font-weight:400';
    const ayuda = document.createElement('span');
    ayuda.textContent = '? Atajos';
    ayuda.style.cssText = 'cursor:pointer;font-size:12px;color:#fde68a';
    ayuda.onclick = () => chuleta();
    const derecha = document.createElement('span');
    derecha.style.cssText = 'display:flex;gap:10px';
    derecha.append(version, ayuda, engranaje);
    derecha.style.alignItems = 'center';
    cab.append(t, derecha);
    p.appendChild(cab);
    document.body.appendChild(p);
    return p;
  }
  // Ventana de ajustes: por secciones, con buscador, interruptores y lo cambiado marcado. Guarda y recarga
  function abrirAjustes() {
    if (document.getElementById('lth-ajustes')) return;
    const actual = { ...AJUSTES_DEFECTO, ...store.get('ajustes', {}) };
    const borr = { ...actual };
    const esc = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const fondo = document.createElement('div');
    fondo.id = 'lth-ajustes';
    fondo.innerHTML = `<style>
      #lth-ajustes{position:fixed;inset:0;z-index:100000;background:rgba(3,7,18,.6);display:flex;align-items:center;justify-content:center;font:13px system-ui,sans-serif}
      #lth-ajustes .caja{background:#111827;color:#e5e7eb;border-radius:14px;width:min(620px,94vw);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.5);border:1px solid #374151}
      #lth-ajustes .cab{padding:14px 18px 10px;border-bottom:1px solid #1f2937}
      #lth-ajustes .cab h2{margin:0;font-size:17px;color:#fff;display:flex;align-items:center;gap:8px}
      #lth-ajustes .cab p{margin:2px 0 10px;color:#9ca3af;font-size:12px}
      #lth-ajustes .buscar{width:100%;box-sizing:border-box;background:#1f2937;border:1px solid #374151;color:#fff;border-radius:8px;padding:7px 10px;font-size:13px}
      #lth-ajustes .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      #lth-ajustes .chip{background:#1f2937;border:1px solid #374151;border-radius:999px;padding:2px 9px;cursor:pointer;font-size:12px;color:#d1d5db}
      #lth-ajustes .chip:hover{border-color:#60a5fa;color:#fff}
      #lth-ajustes .cuerpo{overflow:auto;padding:6px 18px 12px}
      #lth-ajustes .sec{margin-top:12px;background:#0b1220;border:1px solid #1f2937;border-radius:12px;overflow:hidden}
      #lth-ajustes .sec>.t{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;user-select:none}
      #lth-ajustes .sec>.t .ico{font-size:20px;width:28px;text-align:center}
      #lth-ajustes .sec>.t b{font-size:14px;color:#fff}
      #lth-ajustes .sec>.t small{display:block;color:#9ca3af;font-size:11.5px}
      #lth-ajustes .sec>.t .fl{margin-left:auto;color:#6b7280;transition:transform .15s}
      #lth-ajustes .sec.cerrada>.t .fl{transform:rotate(-90deg)}
      #lth-ajustes .sec.cerrada .filas{display:none}
      #lth-ajustes .fila{display:flex;align-items:center;gap:12px;padding:9px 12px;border-top:1px solid #1a2333}
      #lth-ajustes .fila.off{opacity:.38}
      #lth-ajustes .fila .txt{flex:1;min-width:0}
      #lth-ajustes .fila .txt span{color:#f3f4f6}
      #lth-ajustes .fila .txt small{display:block;color:#8b95a7;font-size:11.5px;margin-top:1px}
      #lth-ajustes .punto{width:7px;height:7px;border-radius:50%;background:#f59e0b;display:inline-block;margin-left:6px;vertical-align:middle}
      #lth-ajustes .rst{background:none;border:0;color:#6b7280;cursor:pointer;font-size:13px;padding:0 2px}
      #lth-ajustes .rst:hover{color:#f59e0b}
      #lth-ajustes .ctl input[type=text],#lth-ajustes .ctl input[type=number],#lth-ajustes .ctl select{background:#1f2937;border:1px solid #374151;color:#fff;border-radius:7px;padding:5px 8px;font-size:13px}
      #lth-ajustes .ctl input[type=number]{width:80px;text-align:right}
      #lth-ajustes .ctl input[type=text]{width:150px}
      #lth-ajustes .u{color:#9ca3af;margin-left:4px;font-size:12px}
      #lth-ajustes .sw{position:relative;width:40px;height:22px;flex:none;display:inline-block}
      #lth-ajustes .sw input{opacity:0;width:0;height:0}
      #lth-ajustes .sw i{position:absolute;inset:0;background:#374151;border-radius:999px;transition:.15s;cursor:pointer}
      #lth-ajustes .sw i:before{content:'';position:absolute;width:16px;height:16px;left:3px;top:3px;background:#fff;border-radius:50%;transition:.15s}
      #lth-ajustes .sw input:checked+i{background:#22c55e}
      #lth-ajustes .sw input:checked+i:before{transform:translateX(18px)}
      #lth-ajustes .seg{display:inline-flex;background:#1f2937;border:1px solid #374151;border-radius:8px;overflow:hidden}
      #lth-ajustes .seg button{background:none;border:0;color:#d1d5db;padding:5px 9px;cursor:pointer;font-size:12px}
      #lth-ajustes .seg button.on{background:#2563eb;color:#fff}
      #lth-ajustes .pct{display:flex;align-items:center;gap:8px}
      #lth-ajustes .pct input[type=range]{width:120px;accent-color:#3b82f6}
      #lth-ajustes .pct output{width:42px;text-align:right;font-variant-numeric:tabular-nums;color:#fff;font-weight:600}
      #lth-ajustes .pie{display:flex;gap:8px;align-items:center;padding:12px 18px;border-top:1px solid #1f2937}
      #lth-ajustes .pie .cambios{color:#f59e0b;font-size:12px;margin-right:auto}
      #lth-ajustes .pie button{border:0;border-radius:8px;padding:7px 14px;cursor:pointer;font-size:13px;color:#fff}
      #lth-ajustes .vacio{color:#9ca3af;text-align:center;padding:24px}
    </style>
    <div class="caja">
      <div class="cab"><h2>⚙️ Ajustes <span style="color:#6b7280;font-weight:400;font-size:12px">LogiTycoon Helper</span></h2>
        <p>Se guardan en Tampermonkey y se mantienen al actualizar. <span class="punto"></span> = cambiado respecto al valor por defecto.</p>
        <input class="buscar" placeholder="🔍 Buscar ajuste… (p. ej. repostar, dormir, viajes)">
        <div class="chips"></div></div>
      <div class="cuerpo"></div>
      <div class="pie"><span class="cambios"></span></div>
    </div>`;
    const cuerpo = fondo.querySelector('.cuerpo');
    const chips = fondo.querySelector('.chips');
    const filas = [];
    const activo = (c) => !c.si || (typeof c.si === 'function' ? c.si(borr) : !!borr[c.si]);
    const pintarEstado = () => {
      filas.forEach(({ c, fila, mark }) => {
        fila.classList.toggle('off', !activo(c));
        mark.style.display = String(borr[c.k]) !== String(AJUSTES_DEFECTO[c.k]) ? '' : 'none';
      });
      const n = Object.keys(borr).filter((k) => String(borr[k]) !== String(actual[k])).length;
      fondo.querySelector('.cambios').textContent = n ? `${n} cambio(s) sin guardar` : '';
    };
    const control = (c) => {
      const v = borr[c.k];
      const caja = document.createElement('div');
      caja.className = 'ctl';
      const poner = (x) => { borr[c.k] = x; pintarEstado(); };
      if (c.t === 'check') {
        caja.innerHTML = `<label class="sw"><input type="checkbox" ${v ? 'checked' : ''}><i></i></label>`;
        caja.querySelector('input').onchange = (e) => poner(e.target.checked);
      } else if (c.t === 'select') {
        const ops = c.o();
        if (ops.length <= 3) {
          // Pocas opciones: botones de un toque
          caja.innerHTML = `<div class="seg">${ops.map(([val, txt]) => `<button type="button" data-v="${esc(val)}" class="${String(val) === String(v) ? 'on' : ''}">${esc(txt)}</button>`).join('')}</div>`;
          caja.querySelectorAll('button').forEach((b) => { b.onclick = () => { caja.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === b)); poner(b.dataset.v); }; });
        } else {
          caja.innerHTML = `<select>${ops.map(([val, txt]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(txt)}</option>`).join('')}</select>`;
          caja.querySelector('select').onchange = (e) => poner(e.target.value);
        }
      } else if (c.t === 'pct') {
        caja.innerHTML = `<div class="pct"><input type="range" min="0" max="100" step="1" value="${Number(v) || 0}"><output>${Number(v) || 0} %</output></div>`;
        const r = caja.querySelector('input');
        r.oninput = () => { caja.querySelector('output').textContent = `${r.value} %`; poner(Number(r.value)); };
      } else if (c.t === 'text') {
        caja.innerHTML = `<input type="text" value="${esc(v)}">`;
        caja.querySelector('input').oninput = (e) => poner(e.target.value);
      } else {
        caja.innerHTML = `<input type="number" step="${c.step || 'any'}" value="${esc(v)}">${c.u ? `<span class="u">${c.u}</span>` : ''}`;
        caja.querySelector('input').oninput = (e) => poner(Number(e.target.value) || 0);
      }
      return caja;
    };
    const plegadas = store.get('ajustesPlegados', {});
    SECCIONES_AJUSTES.forEach((sec) => {
      const el = document.createElement('div');
      el.className = `sec${plegadas[sec.t] ? ' cerrada' : ''}`;
      el.innerHTML = `<div class="t"><span class="ico">${sec.i}</span><div><b>${sec.t}</b>${sec.d ? `<small>${sec.d}</small>` : ''}</div><span class="fl">▾</span></div><div class="filas"></div>`;
      el.querySelector('.t').onclick = () => { el.classList.toggle('cerrada'); store.set('ajustesPlegados', { ...store.get('ajustesPlegados', {}), [sec.t]: el.classList.contains('cerrada') }); };
      const cont = el.querySelector('.filas');
      sec.c.forEach((c) => {
        const fila = document.createElement('div');
        fila.className = 'fila';
        fila.innerHTML = `<div class="txt"><span>${c.l}</span><span class="punto" title="Cambiado"></span>${c.d ? `<small>${c.d}</small>` : ''}</div>`;
        const mark = fila.querySelector('.punto');
        const rst = document.createElement('button');
        rst.className = 'rst';
        rst.title = `Volver al valor por defecto (${AJUSTES_DEFECTO[c.k]})`;
        rst.textContent = '↺';
        let ctl = control(c);
        rst.onclick = () => { borr[c.k] = AJUSTES_DEFECTO[c.k]; const nuevo = control(c); ctl.replaceWith(nuevo); ctl = nuevo; pintarEstado(); };
        fila.append(ctl, rst);
        cont.appendChild(fila);
        filas.push({ c, fila, mark, sec: el, texto: `${sec.t} ${c.l} ${c.d || ''} ${c.k}`.toLowerCase() });
      });
      cuerpo.appendChild(el);
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = `${sec.i} ${sec.t}`;
      chip.onclick = () => { el.classList.remove('cerrada'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      chips.appendChild(chip);
    });
    const vacio = document.createElement('div');
    vacio.className = 'vacio';
    vacio.textContent = 'Ningún ajuste coincide con la búsqueda';
    vacio.style.display = 'none';
    cuerpo.appendChild(vacio);
    fondo.querySelector('.buscar').oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      let alguno = false;
      cuerpo.querySelectorAll('.sec').forEach((el) => {
        const suyas = filas.filter((f) => f.sec === el);
        suyas.forEach((f) => { f.fila.style.display = !q || f.texto.includes(q) ? '' : 'none'; });
        const ver = suyas.some((f) => f.fila.style.display !== 'none');
        el.style.display = ver ? '' : 'none';
        if (q && ver) el.classList.remove('cerrada');
        alguno = alguno || ver;
      });
      vacio.style.display = alguno ? 'none' : '';
    };
    const pie = fondo.querySelector('.pie');
    const mk = (texto, color, fn) => { const b = document.createElement('button'); b.textContent = texto; b.style.background = color; b.onclick = fn; return b; };
    pie.append(
      mk('Todo por defecto', '#4b5563', () => { if (confirm('¿Volver todos los ajustes a sus valores por defecto?')) { store.set('ajustes', {}); location.reload(); } }),
      mk('Cancelar', '#374151', () => fondo.remove()),
      mk('Guardar', '#2563eb', () => {
        // Solo se guardan las claves conocidas (así no se arrastran ajustes que ya no existen)
        const nuevo = {};
        Object.keys(AJUSTES_DEFECTO).forEach((k) => { nuevo[k] = borr[k]; });
        store.set('ajustes', nuevo);
        location.reload();
      }),
    );
    pintarEstado();
    fondo.addEventListener('click', (e) => { if (e.target === fondo) fondo.remove(); });
    // Con la ventana abierta, las teclas no llegan a los atajos del juego ni del script (escribir, Espacio en un
    // interruptor…); solo Escape, que la cierra
    const teclas = (e) => {
      if (!document.getElementById('lth-ajustes')) { window.removeEventListener('keydown', teclas, true); return; }
      if (e.key === 'Escape') { fondo.remove(); window.removeEventListener('keydown', teclas, true); e.stopPropagation(); return; }
      e.stopPropagation();
    };
    window.addEventListener('keydown', teclas, true);
    document.body.appendChild(fondo);
    setTimeout(() => fondo.querySelector('.buscar').focus(), 50);
  }

  function boton(texto, fn) {
    const b = document.createElement('button');
    b.textContent = texto;
    b.style.cssText = 'background:#3b82f6;color:#fff;border:0;border-radius:5px;padding:6px 10px;cursor:pointer;text-align:left';
    b.onclick = () => fn(b);
    panel().appendChild(b);
    return b;
  }
  function nota(html) {
    const d = document.createElement('div');
    d.className = 'lth-nota';
    d.innerHTML = html;
    panel().appendChild(d);
    return d;
  }
  function copiar(texto, nombreArchivo) {
    if (typeof GM_setClipboard === 'function') GM_setClipboard(texto);
    else navigator.clipboard?.writeText(texto);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv' }));
    a.download = nombreArchivo;
    a.click();
  }
  // Mantenimiento por km del conjunto con la edad media guardada de la flota
  const mantKm = () => CFG.mantBaseKm + CFG.mantPorAnioKm * store.get('edadFlota', 2);

  // ===== 1.5 Peticiones al juego =====
  // TODAS las lecturas y acciones pasan por una sola fila, con al menos 450 ms entre una y otra, también entre
  // pestañas (la hora de la última se guarda en Tampermonkey): así nunca salta la pantalla de espera del juego.
  // Las lecturas de fondo (que no esperas, como el neto previsto) se ceden: esperan a que lleves 3 s sin acciones.
  const RITMO_MS = 450;
  const AJAX = { 'X-Requested-With': 'XMLHttpRequest' }; // sin esta cabecera el juego contesta «¡Solicitud no válida!»
  let colaLecturas = Promise.resolve();
  let ultimaAccion = 0;
  const esperarMs = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function peticion(url, opciones = {}, { accion = false } = {}) {
    if (accion) ultimaAccion = Date.now();
    const turno = colaLecturas.then(async () => {
      const falta = RITMO_MS - (Date.now() - store.get('ultimaLectura', 0));
      if (falta > 0) await esperarMs(Math.min(falta, RITMO_MS));
      store.set('ultimaLectura', Date.now());
      return fetch(url, { credentials: 'same-origin', cache: 'no-store', ...opciones }).then((r) => r.text());
    });
    colaLecturas = turno.catch(() => {});
    return turno;
  }
  const aDoc = (html) => new DOMParser().parseFromString(html, 'text/html');
  const cargarDoc = (url) => peticion(url).then(aDoc);
  async function cargarDocFondo(url) {
    while (Date.now() - ultimaAccion < 3000) await esperarMs(1000);
    return cargarDoc(url);
  }

  // ===== 1.6 Avisos de lectura: si el juego cambia una página y el script ya no la entiende, se dice =====
  const fallosVistos = new Set();
  function fallo(que, detalle) {
    if (fallosVistos.has(que)) return;
    fallosVistos.add(que);
    console.warn('[LTH] No pude leer:', que, detalle || '');
    let caja = document.getElementById('lth-fallos');
    if (!caja) { caja = nota(''); caja.id = 'lth-fallos'; }
    caja.innerHTML = `<span class="lth-mal">⚠ No pude leer ${[...fallosVistos].join(', ')}</span>` +
      `<br><span class="lth-dim">Puede que el juego haya cambiado esta página: los datos de aquí pueden no ser fiables. Avísame (detalle en la consola, F12).</span>`;
  }
  // Comprobaciones por página, un poco después de cargar: lo que el juego muestra frente a lo que el script entendió
  function comprobarPagina() {
    const texto = document.body.textContent;
    const hay = (sel) => document.querySelector(sel);
    if (['trips', 'trips_all', 'concernfreights'].includes(pagina)) {
      const conRadios = [...document.querySelectorAll('table')].some((t) => t.querySelector('input[type=radio], input[type=checkbox]'));
      if (conRadios && !hay('table[data-lth]')) fallo('la tabla de viajes (pago y distancia)');
    } else if (pagina === 'warehouse') {
      if (/#\d+/.test(texto) && /Carga|Estado/.test(texto) && !leerCargas(document).length && hay('table tr[onclick]')) fallo('las cargas del almacén');
    } else if (pagina === 'freight') {
      if (!/Carga #\d+ \S+/.test(texto.replace(/\s+/g, ' '))) fallo('el estado de la carga');
      else if (!/Beneficio bruto/.test(texto)) fallo('el pago de la carga (Beneficio bruto)');
    } else if (pagina === 'garage') {
      if (hay('[onclick*="garage_truck"], a[href*="garage_truck"]') && !leerCamionesGaraje(document).length) fallo('los camiones del garaje');
    } else if (pagina === 'employees') {
      if (hay('table') && /Camionero/.test(texto) && !leerPersonal(document).length) fallo('la lista de empleados');
    } else if (pagina === 'contracts' || pagina === 'utilities') {
      if (hay('form input[type=radio][name="id"]') && !hay('.lth-ratio')) fallo('las ofertas (precio por unidad y hora)');
    } else if (pagina === 'fuelstation') {
      if (!/No tienes camiones que necesiten repostar/.test(texto) && /Repostar|Corporación/.test(texto) && !/ProgressBar\(/.test(document.body.innerHTML)) fallo('el combustible de los camiones');
    } else if (pagina === 'home') {
      if (!isFinite(num((texto.replace(/\s+/g, ' ').match(/€ ?([\d.]+) Cuenta de pago/) || [])[1]))) fallo('el dinero de Inicio (historial)');
    } else if (pagina === 'employees_select') {
      if (!/Edad: \d+ años/.test(texto.replace(/\s+/g, ' '))) fallo('la edad del empleado');
    }
  }

  // ===== 1.7 Novedades: la primera vez que se carga una versión nueva se enseña qué ha cambiado =====
  const NOVEDADES = {
    '1.11': 'Contratar de golpe: en Contratar (camioneros o mozos) se calcula un plan por ciudades, con los camiones sin su camionero o mozo y los que se jubilan en 3 días en cada sitio. Un solo Espacio los contrata todos, cada uno en su ciudad, y a los camioneros les sube la licencia objetivo en lote, sin ir ficha por ficha. Si el juego rechaza algo (dinero, nivel…), se para y lo dice. U contrata uno solo, como antes.',
    '1.10': 'Vender camiones y remolques: basta una V. Se envía la venta del juego directamente, como si pulsaras «Sí» en su confirmación, y se pasa al siguiente. Mantener o repetir la V no vende dos veces.',
    '1.09': 'La vuelta a casa pasa a la tecla C en el Almacén (la H ya pliega el panel: con las dos a la vez se plegaba el panel al activar el modo). Chuleta (?) al día: P, C y el nuevo comportamiento del Espacio en Viajes.',
    '1.08': 'Almacén: otro caso de carga de más. Leer el garaje lleva unos segundos y, si mientras tanto un camión arrancaba a conducir, el garaje lo veía aún aparcado en su ciudad y contaba como libre. Ahora el Almacén se lee antes y después del garaje y lo que se ha puesto en marcha entre medias se resta (una lectura más por cálculo de huecos).',
    '1.07': 'Almacén: ya no coge cargas de más en ciudades por las que la flota está de paso. Con los tiempos −75 % una carga podía salir y terminar entre dos comprobaciones; al terminar desaparecía de la lista y su camión volvía a contar como libre en la ciudad de salida. Ahora lo gastado se cuenta por las cargas aceptadas en la última lectura y las que coge el script, y si esa lectura tiene más de 2 min se rehace antes de aceptar.',
    '1.06': 'Viajes: arreglado que se aceptaran viajes sin fin desde una ciudad sin hueco. Un segundo Espacio en 5 s aceptaba igualmente, así que pulsando seguido uno avisaba y el siguiente aceptaba. Ahora el Espacio nunca acepta un viaje sin camión y remolque libres en su salida; para forzarlo a propósito, Enter tras el aviso.',
    '1.05': 'Viajes: el panel de rutas se llama «Llevar camiones a una ciudad» (antes seguía titulado «Volver a <sede>»); con una ruta guardada, «Ruta a <destino>».',
    '1.04': 'Viajes: fuera «Calcular ruta a casa» (para toda la flota está «🏠 Vuelta a casa»; para unos pocos, «📍 Llevar camiones a una ciudad…», que ahora viene con tu sede puesta). Con la vuelta a casa activa, Viajes y el Almacén explican qué hace el Espacio en cada sitio.',
    '1.03': 'Vuelta a casa con saltos: si en una ciudad no hay viaje que acerque, o el camión ya está cerca de la sede (menos de 800 km), se busca una cadena de hasta 3 viajes que llegue a casa aunque el primero aleje un poco, y se coge su primer tramo. Así Zaragoza o Lyon no se quedan esperando a que salga un directo. La ruta de cada ciudad se recuerda 10 min.',
    '1.02': 'Vuelta a casa con geografía real: las distancias a la sede salen de las coordenadas de las ciudades (el mismo archivo que usa el mapa de Inicio), así cada camión, aunque no haya viaje a casa, va cogiendo el que más lo acerca de verdad hacia tu país. La primera vez se completa la lista de ciudades de cada país (unas lecturas, una sola vez).',
    '1.01': 'Vuelta a casa de toda la flota (C en el Almacén, o botón en Viajes): cada camión que queda libre coge el viaje que más lo acerca a la sede (directo si lo hay; si no, el que más acerca y, entre parecidos, el que más paga), así vuelven todos cobrando. Los que ya están en la sede se quedan. El panel cuenta cuántos han llegado. Las distancias a la sede se aprenden de los viajes que salen de ella y se guardan.',
    '1.00': 'Remolques de varios tipos, en Viajes y en el Almacén: el hueco de cada ciudad se cuenta por tipo de remolque. En Viajes, el marcado automático, los mejores bloques, el atenuado de filas y el aviso al aceptar miran que haya remolque libre del tipo del viaje (antes solo contaban camiones y podía marcarte un viaje de Refrigerado con solo un remolque Defecto libre). En el Almacén solo se coge un viaje de un tipo con remolque libre allí.',
    '0.99': 'Coger viajes desde el Almacén con remolques de varios tipos: el hueco se cuenta por tipo de remolque en cada ciudad y solo se coge un viaje de un tipo que tenga remolque libre allí.',
    '0.98': 'Neumáticos al descargar: en el modo lista, al llegar cada camión se miran sus neumáticos (solo si no se miraron hace poco) y, si van bajos o no son de la temporada, se cambian ahí mismo comprando si hace falta. Al montar un juego se venden los gastados de la reserva (por debajo del 20 %). En el Almacén, aviso de cargas aceptadas sin camión (ni libre en su ciudad ni de camino) con un botón que calcula en Viajes la ruta para llevar los que faltan. Todo se activa o quita en Ajustes (nueva sección Neumáticos).',
    '0.97': 'Neumáticos: ya no se monta un juego gastado de la reserva (montaba el mejor del tipo aunque fuera un 8 %, y el camión seguía sin poder salir). Solo se usan juegos de la reserva al 40 % o más y mejores que el que lleva; si no hay, se compra uno nuevo. Si con el juego cambiado sigue sin salir, el siguiente Espacio compra y monta uno nuevo.',
    '0.96': 'Ajustes rehechos: por secciones (flota, premium, Almacén, combustible, refinerías, viajes, avisos, empresa) con explicación, buscador, interruptores, deslizadores para los %, botones para pocas opciones, un punto naranja en lo cambiado y ↺ para volver al valor por defecto. Los que dependen de otro se atenúan si ese está apagado. Arreglado: el % de repostar salía dos veces (era el mismo ajuste y una casilla pisaba a la otra).',
    '0.95': 'Repostar en el modo lista: ahora al ir a descargar (justo antes), no al terminar, para que llene mientras descarga. Si el juego no dejara descargar mientras reposta, la carga espera un momento y se sigue con las demás.',
    '0.94': 'Rutas con N camiones: nunca se piden más viajes que camiones con remolque libres en la ciudad de salida (antes pedías 9, había 6 y te hacía coger 9). Si faltan, el panel lo dice y un botón añade los que faltan desde la siguiente ciudad más cercana, con su propia cuenta por tramo. Los camiones que aún vienen de camino ya no cuentan como libres para salir.',
    '0.93': 'Menos lecturas: el token ya no se lee en cada carga de página, solo cuando el juego lo rechaza (una vez por sesión). Repostar al terminar no añade lecturas: el camión se apunta con las que ya se hacían al asignar o al comprobar el combustible, y se borra al terminar la carga.',
    '0.92': 'Acciones desde el Almacén con «¡Solicitud no válida!»: era el token de la sesión guardado de la vez anterior; al volver a entrar en el juego cambia. Ahora, si el juego lo rechaza, se renueva solo (una lectura por sesión) y se repite la acción. Repostar al terminar sin lecturas de más: el camión se apunta con las lecturas que ya se hacían al asignar o al mirar el combustible, y se olvida al terminar.',
    '0.91': 'Repostar al terminar, arreglado: la ficha de una carga ya llegada no enseña el camión ni su depósito, así que nunca repostaba. Ahora el camión y su combustible se apuntan al mandarla a conducir (o al abrir su ficha) y al terminar se reposta si lo que le queda está por debajo del % de Ajustes.',
    '0.90': 'Pausa de coger viajes, a prueba de carreras: si pausabas mientras el script buscaba el mejor viaje o leía los huecos, al terminar esa búsqueda volvía a ofrecer (y coger) el viaje. Ahora la pausa se mira en cada paso y justo antes de aceptar.',
    '0.89': 'Neumáticos desde el Almacén: al arreglar una carga bloqueada por neumáticos, se montan y se manda a conducir en la misma pulsación (antes se ponía en verde sin haber salido y la lista volvía a ella más tarde para mandarla). Repostando o durmiendo se queda en azul hasta que sale. Ya no se apunta dos veces el mismo arreglo.',
    '0.88': 'Coger viajes desde el Almacén, rehecho: todo se lee al momento (antes el garaje venía de una caché de 45 s y un camión que ya había salido seguía contando en su ciudad); los que vienen de camino ya no cuentan (ajuste para volver a contarlos); tope global de cargas = camiones; y justo antes de aceptar se relee el Almacén. Nuevo: P o el botón «⏸ Pausar coger viajes» para acabar sin cargas. Repostaje: en el modo lista ya no te manda a la Estación antes de descargar (se pisaba con el resto); cada camión se reposta al terminar su carga si lleva menos del 60 %.',
    '0.87': 'Revisión general: código ordenado por bloques con índice; todas las llamadas al juego van por una sola fila con el mismo ritmo (antes había tres copias); el neto previsto de Viajes cede el paso a tus pulsaciones; tras «terminar» el hueco para coger viajes se recalcula agrupado (cada 8 s como mucho); comentarios de ajustes corregidos.',
    '0.86': 'Coger viajes desde el Almacén: ya no coge de más. Contaba con la lista de la página (sin las aceptadas por detrás) y con camiones sin remolque de tu tipo; ahora lee las aceptadas al momento y el hueco es el menor entre camiones libres y remolques de tu tipo libres.',
    '0.85': 'Neumáticos desde el Almacén: «Objeto comprado» cuenta siempre como compra hecha; compra y monta en la misma pulsación.',
    '0.84': 'Neumáticos desde el Almacén: la compra se daba por fallida aunque salía bien (el juego contesta «Info»); ahora compra y monta en la misma pulsación.',
    '0.83': 'Neumáticos desde el Almacén: si no hay juegos de reserva, el mismo Espacio compra uno (2.000 €) y lo monta.',
    '0.82': 'Acciones extra visibles: un cartel grande arriba dice qué se está haciendo (repostar, neumáticos, dormir, coger viaje) y cómo ha ido; la línea del panel se colorea según la acción.',
    '0.81': 'Almacén: coge viajes para las ciudades con camiones libres sin ir a Viajes (respeta las rutas planificadas); arregla los bloqueos en la misma fila con un Espacio (repostar, montar neumáticos, dormir al camionero); y al terminar una carga manda a dormir a los cansados de esa ciudad.',
    '0.80': 'Contratar: si no falta gente en ninguna ciudad, se contrata en la sede.',
    '0.79': 'Contratar: la ciudad por defecto es donde faltan camioneros o mozos (más camiones que gente), y lo dice; la ciudad elegida a mano se recuerda solo 30 min.',
    '0.78': 'Panel: con mucha información ya no se sale de la pantalla; se desplaza por dentro con la rueda y la cabecera queda fija arriba.',
    '0.77': 'Rutas por tipo de remolque: se leen los remolques del garaje (tipo y ciudad) y la salida automática solo cuenta ciudades con camión y remolque de ese tipo libres. «Ruta a otra ciudad» es ahora un formulario con lista de tipos (cuántos libres y dónde) y de ciudades de salida. El proyecto dice cuántos remolques de su tipo tienes y dónde.',
    '0.76': 'Rutas a proyectos/ciudades: elige solo la ciudad de salida (la más cercana con camiones libres y, de las 3 mejores, la ruta con menos tramos). En la lista de proyectos, tu ciudad más cercana a cada uno.',
    '0.75': 'Proyectos: en la lista se destacan los de tu tipo de remolque (los demás se atenúan), con cuántos camiones tienes en su ciudad y un botón para llevar los que falten.',
    '0.74': 'Rutas a cualquier ciudad: en Viajes, «📍 Ruta a otra ciudad…» (ciudad, cuántos camiones, tipo y desde dónde); el tramo se marca hasta aceptar los camiones pedidos. En la página de un proyecto, «Llevar N camiones a <origen>» lo calcula directamente.',
    '0.73': 'Neumáticos: cola fija (ya no se salta camiones), búsqueda reutilizada 2 min, y si faltan juegos te lleva a comprar justo los que faltan y de ahí a cambiarlos. Almacén: recuadro «Bloqueadas» con el motivo (neumáticos, combustible, descanso u otro) y un botón para arreglar cada uno; al acabar la lista, el Espacio te lleva a arreglarlas.',
    '0.72': 'Neumáticos: «Buscar gastados» mira siempre de nuevo (con el premium un viaje gasta mucho y el dato guardado se quedaba viejo). En el Almacén, si una carga no sale por neumáticos, se apunta su camión y aparece un enlace para cambiárselos.',
    '0.71': 'Neumáticos: solo se revisan los camiones aparcados (los que circulan no se pueden cambiar). En Garaje, «Buscar gastados entre los aparcados» los lista (clic para ir) y la serie con Espacio pasa solo por esos.',
    '0.70': 'Estación de servicio con camiones en varios países (va por pestañas): el panel muestra cuántos hay en cada país y, acabado uno, el Espacio pasa al siguiente país con camiones por repostar.',
    '0.69': 'Almacén escalonado: cuando no queda nada pendiente, la lista se recarga sola (como mucho una vez por minuto) y luego vigila el Almacén cada 30 s; al haber algo que hacer, se recarga.',
    '0.68': 'Almacén escalonado: ya no da por lista una carga por tiempo estimado (eso reintentaba cargas hechas y las ponía en rojo); cuando toca, relee el Almacén y actúa con el estado real.',
    '0.67': 'Almacén escalonado: cada carga avanza en cuanto puede (conducir nada más acabar de cargar, descargar en cuanto llega), sin bloques ni recargas. Viajes: al llenarse una ciudad se marca solo el mejor viaje de la siguiente ciudad con hueco, así se llenan todas a golpe de Espacio.',
    '0.66': 'Almacén: las cargas en amarillo (frenadas, camioneros durmiendo) se aplazan unos segundos y se sigue con las demás, en vez de quedarse en bucle; si solo quedan esas, se reintentan solas.',
    '0.65': 'Balance de camiones por ciudad rehecho: los camiones cargando cuentan para su destino y no para el origen, y el ajuste con el total ya no carga todo el sobrante a una sola ciudad (con la flota repartida salían camiones de más en Murcia). El garaje se relee cada 45 s.',
    '0.64': 'Almacén: botón «😴 Dormir camioneros cansados (Z)» para buscarlos cuando quieras; luego cada Espacio duerme a uno.',
    '0.63': 'Traslados: ya no pide mozos en ciudades a las que solo llegan camiones (el mozo viaja con la carga); solo si hay enfermos o más camiones aparcados que mozos.',
    '0.62': 'Descanso: el tiempo de dormir es proporcional al cansancio (~1,85 s por cada % que falta con el premium); el aviso de cuándo despiertan usa ese cálculo.',
    '0.61': 'Descanso: antes de cargar o de conducir desde el Almacén, si hay camioneros parados por debajo del 70 % (ajustable), el Espacio los manda a dormir de uno en uno (como el «Dormir todo» de Premium); las aceptadas esperan a que despierten en vez de saltarse.',
    '0.60': 'Traslados de personal por puesto: solo propone mover camioneros o mozos parados a ciudades donde falten de ese puesto (por enfermos o por más camiones que camioneros), cada uno a su destino; si falta gente y no hay parados, lo dice.',
    '0.59': 'Contratar en serie con Espacio también para gerentes, contables, gerentes de RR. HH. y gerentes técnicos.',
    '0.58': 'Combustible de la corporación: los camiones por país ya no cuentan las cargas aceptadas ni las que están terminando (salían más camiones de los que hay).',
    '0.57': 'Medir una vuelta también cuenta las acciones hechas desde el Almacén (antes solo las de la página de cada carga).',
    '0.56': 'Concesionario y tienda de remolques: la cuenta de compras va por tandas (botón para ponerla a 0) y se puede fijar cuántos comprar; al llegar, el Espacio deja de comprar.',
    '0.55': 'Ruta de vuelta a casa: en Viajes, «Calcular ruta a casa» busca la cadena de viajes (de tu tipo de remolque) más corta hasta la sede y marca el tramo que toca cada vez que entras en Viajes.',
    '0.54': 'Asignar y cargar desde el Almacén más rápido: acciones al ritmo de antes (450 ms) y una lectura menos (el combustible se mira al ir a conducir).',
    '0.53': 'Vuelta desde el Almacén: al final de la lista, Espacio recarga el Almacén (estados al día y reintento de las que fallaron); R recarga en cualquier momento.',
    '0.52': 'Vuelta desde el Almacén: en las aceptadas, un solo Espacio asigna empleado, camión y remolque y empieza a cargar.',
    '0.51': 'Combustible antes de conducir: un camión que está repostando cuenta como lleno (antes podía darlo por vacío).',
    '0.50': 'Vuelta desde el Almacén: si el juego frena una acción por ir demasiado rápido, se reintenta sola (hasta 2 veces) en vez de quedar en rojo; las acciones van algo más espaciadas.',
    '0.49': 'Vuelta desde el Almacén: antes de mandar a conducir se comprueba que el camión lleva combustible para todo el viaje; si no llega, no sale (fila naranja) y te avisa para repostar.',
    '0.48': 'Vuelta desde el Almacén: el Espacio hace la acción de la siguiente carga sin abrir su página (descargar, terminar, conducir; en las aceptadas, un Espacio asigna empleado, camión y remolque y otro carga). O abre la carga, S la salta.',
    '0.47': 'Garaje → Neumáticos: el Espacio vende los gastados uno tras otro (antes solo vendía el primero).',
    '0.46': 'Neumáticos camión a camión: tras montar el juego, el juego te lleva a la ficha del camión; desde ahí ahora se abre solo el siguiente.',
    '0.45': 'Neumáticos camión a camión: en Garaje, «Cambiar gastados camión a camión» abre el primero; en su página de Cambiar, Espacio monta el mejor juego del tipo que toca y pasa al siguiente (salta los que ya están bien). En Garaje → Neumáticos, Espacio vende el juego más gastado.',
    '0.44': 'Cargas: primero terminar, descargar y mandar a conducir; luego esperar a las que descargan; luego las aceptadas. Antes de empezar a descargar, si hay camiones por repostar, el Espacio te lleva antes a la Estación y de ahí vuelve al Almacén. El combustible de la corporación muestra los países donde están tus camiones. El script arranca solo al cambiar de página dentro del juego. Corregido el ⛽ de destino en Viajes para países a partir de Rumanía.',
    '0.43': 'Cargas: al acabar un bloque te lleva a la primera que está descargando/cargando y espera a que termine (ya no salta a otro bloque). La ronda hasta Estación y Viajes pasa a ser un ajuste (desactivado).',
    '0.42': 'Contratar en serie con Espacio (tipo y ciudad recordados, objetivo de reemplazos por jubilación y licencias después); en Empleados, cuántos se jubilan en 3 días por puesto. Cargas: se evita el refresco del juego al pasar a la siguiente.',
    '0.41': 'Cargas más rápidas: la siguiente ficha se precarga por detrás, y tras cargar/conducir/descargar/terminar pasas directamente a la siguiente sin recargar la actual.',
    '0.40': 'Camiones por ciudad: ya no cuenta dos veces los camiones que han llegado sin descargar (ni el que llega justo mientras se lee).',
    '0.39': 'Ronda encadenada con el Espacio (Almacén → cargas → Almacén / Estación → Viajes → Almacén), mejores bloques de viajes por ruta, panel plegado en una línea que se abre al pasar el ratón, y Refinerías/Estaciones de la corporación detectadas al cambiar de pestaña.',
    '0.38': 'Cuenta atrás en la pestaña y aviso (notificación y sonido) cuando llegan los camiones; en Rellenar crudo, sin pendientes el Espacio vuelve a Refinerías.',
    '0.37': 'Inicio: los camiones que puedes comprar cuentan los niveles de garaje y almacén que hacen falta; el resumen se actualiza tras rellenar o transportar en las refinerías.',
    '0.36': 'Inicio: resumen del día (técnico, luz y agua, jubilaciones, licencias, neumáticos, refinerías y estaciones) y cuántos camiones puedes comprar. Viajes: ⛽ con el combustible de la corporación en el país de destino.',
    '0.35': 'Cargas: el Espacio ya no vuelve a una carga anterior que ya habías hecho; la lista se corrige con el estado real de cada carga al abrirla.',
    '0.34': 'Neumáticos de temporada: en la Tienda general, Espacio compra juegos hasta tener uno por camión; en el Garaje, se señala el botón que los cambia todos.',
    '0.33': 'Refinerías: el hueco de cada estación cuenta el combustible que ya va de camino (también el que envían otros de la corporación).',
    '0.32': 'Aviso en el panel si el juego cambia una página y el script ya no la entiende; estas novedades tras cada actualización.',
    '0.31': 'Rellenar refinerías de crudo con Espacio (S salta), con precio máximo opcional en Ajustes.',
    '0.30': 'Transporte de combustible: velocidad como ajuste (inmediata) y siempre a la estación de su propio país.',
    '0.29': 'Refinerías → estaciones de la corporación con Espacio; hueco libre de cada estación.',
  };
  function mostrarNovedades() {
    const v = (typeof GM_info !== 'undefined' && GM_info.script?.version) || '';
    const vista = store.get('versionVista', null);
    if (!v || vista === v) return;
    if (vista === null) { store.set('versionVista', v); return; } // primera instalación: nada que contar
    const caja = nota(`<b>🆕 Actualizado a v${v}</b>` + (NOVEDADES[v] ? `<br>${NOVEDADES[v]}` : '') +
      '<br><span class="lth-dim">Historial completo en el repositorio de GitHub</span>');
    boton('Entendido', (b) => { store.set('versionVista', v); caja.remove(); b.remove(); }).classList.add('lth-sec');
  }


  // ===== 1.8 Chuleta de atajos: tecla ? (o «? Atajos» en el panel) =====
  const VIAJES_ATAJOS = [['↑ ↓', 'Elegir viaje (el mejor queda junto al botón)'], ['Espacio / Enter', 'Aceptar el viaje marcado; se queda marcado para repetir'],
    ['Espacio', 'Si la salida no tiene camión y remolque libres, solo avisa (nunca acepta); si TODO está completo, el segundo Espacio te lleva al Almacén'], ['Enter (tras el aviso)', 'Aceptar igualmente uno de más'], ['Clic en la fila', 'Marcar ese viaje']];
  const ATAJOS = {
    trips: VIAJES_ATAJOS, trips_all: VIAJES_ATAJOS, concernfreights: VIAJES_ATAJOS,
    warehouse: [['Espacio', 'Hacer la acción de la siguiente carga (o abrirla, sin la vuelta desde el Almacén)'], ['O', 'Abrir la carga marcada'], ['S', 'Saltar la carga marcada (o el repostaje)'], ['R', 'Recargar el Almacén (también Espacio al final de la lista)'], ['Z', 'Buscar camioneros cansados; luego Espacio los duerme de uno en uno'], ['P', 'Pausar / reanudar coger viajes'], ['C', 'Vuelta a casa de toda la flota (activar / quitar)']],
    freight: [['1', 'Asignar empleados'], ['2', 'Asignar camión'], ['3', 'Asignar remolque'], ['A', 'Asignar todo (premium)'],
      ['D', 'Acción principal: cargar, conducir, descargar, terminar'], ['N', 'Siguiente carga pendiente (mismo bloque)'],
      ['Espacio', 'El siguiente paso que falte; si el combustible no llega, el primero solo avisa; sin más cargas, sigue la ronda (Almacén o Estación)']],
    fuelstation: [['C', 'Repostar el marcado con la corporación'], ['P', 'Repostar en estación pública'], ['T', 'Repostar del tanque propio'],
      ['Espacio', 'Repostar con la fuente por defecto; sin más camiones, ir a Viajes'], ['S', 'Saltar este camión'], ['N', 'Página siguiente']],
    garage_truck: [['Espacio', 'Montar navegación → bloqueo → ir al siguiente al que le falte'], ['N', 'Siguiente camión con algo pendiente'], ['V', 'Vender (sin confirmación) y pasar al siguiente']],
    garage_trailer: [['N', 'Siguiente remolque'], ['V', 'Vender (sin confirmación) y pasar al siguiente']],
    truckstore: [['Espacio', 'Comprar otra cabina del modelo marcado']],
    trailerstore: [['Espacio', 'Comprar otro remolque del modelo marcado']],
    employees_upgrade: [['Espacio', 'Subir la licencia hasta el objetivo y pasar al siguiente camionero'], ['N', 'Siguiente camionero']],
    contracts: [['↑ ↓', 'Cambiar de oferta'], ['Espacio / Enter', 'Aceptar la oferta marcada (se queda marcada)']],
    utilities: [['↑ ↓', 'Cambiar de oferta'], ['Espacio / Enter', 'Aceptar la oferta marcada (se queda marcada)']],
    employees_hire: [['Espacio', 'Contratar uno (tipo y ciudad recordados); al llegar al objetivo, subir licencias a los nuevos']],
    garage_truck_wtires: [['Espacio', 'Montar el mejor juego del tipo que toca y pasar al siguiente camión']],
    company_tires: [['Espacio', 'Vender el juego más gastado (por debajo del 20 %)']],
    shopcompany: [['Espacio', 'Comprar un juego de neumáticos (hasta tener uno por camión)'], ['I / V', 'Elegir invierno o verano']],
    concernoilrefineries_fill: [['Espacio', 'Rellenar de crudo la refinería marcada y pasar a la siguiente; sin pendientes, volver a Refinerías'], ['S', 'Saltar esta refinería']],
    concernoilrefineries_transportinfo: [['Espacio', 'Transportar al destino marcado y volver a Refinerías']],
  };
  const ATAJOS_SIEMPRE = [['H', 'Plegar / desplegar el panel'], ['?', 'Esta chuleta'], ['Esc', 'Cerrar la chuleta']];
  function chuleta() {
    const ya = document.getElementById('lth-chuleta');
    if (ya) { ya.remove(); return; }
    const fila = ([k, d]) => `<tr><td style="padding:6px 14px 6px 0;white-space:nowrap;vertical-align:top">` +
      (/^(Clic|Botón)/.test(k) ? [`<b style="color:#fde68a">${k}</b>`] : k.split(' ')).map((x) => (x.startsWith('<b') ? x : (/^[×/]/.test(x) || x === '/' ? x : `<kbd style="display:inline-block;min-width:22px;text-align:center;padding:3px 8px;margin:0 2px;border:1px solid #4b5563;border-bottom-width:3px;border-radius:6px;background:#1f2937;color:#fde68a;font:600 14px system-ui">${x}</kbd>`))).join(' ') +
      `</td><td style="padding:6px 0;color:#e5e7eb">${d}</td></tr>`;
    const propios = ATAJOS[pagina] || [];
    const fondo = document.createElement('div');
    fondo.id = 'lth-chuleta';
    fondo.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center';
    fondo.innerHTML = `<div style="background:#111827;color:#e5e7eb;border:1px solid #374151;border-radius:12px;padding:20px 24px;max-width:560px;width:90%;font:15px/1.5 system-ui;box-shadow:0 10px 40px rgba(0,0,0,.5)">
      <div style="font-size:18px;font-weight:700;margin-bottom:10px">Atajos en esta página</div>
      ${propios.length ? `<table style="border-collapse:collapse;width:100%">${propios.map(fila).join('')}</table>` : '<div style="color:#9ca3af">Esta página no tiene atajos propios.</div>'}
      <div style="font-size:13px;color:#9ca3af;margin:14px 0 4px;text-transform:uppercase;letter-spacing:.05em">En todas las páginas</div>
      <table style="border-collapse:collapse;width:100%;font-size:14px">${ATAJOS_SIEMPRE.map(fila).join('')}</table></div>`;
    fondo.addEventListener('click', (e) => { if (e.target === fondo) fondo.remove(); });
    document.body.appendChild(fondo);
  }
  document.addEventListener('keydown', (e) => {
    if (/input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === '?') { e.preventDefault(); chuleta(); }
    else if (e.key === 'Escape') document.getElementById('lth-chuleta')?.remove();
  });


  // ===== 1.9 Cronómetro de vuelta: apunta la hora de tus clics en las fichas de carga (sin llamadas) =====
  // Pasadas: Aceptado (asignar + cargar) · Cargado (conducir) · Llegado (descargar) · Descargado (terminar)
  const FASES_CRONO = ['Aceptado', 'Cargado', 'Llegado', 'Descargado'];
  const NOMBRE_FASE = { Aceptado: 'cargar', Cargado: 'conducir', Llegado: 'descargar', Descargado: 'terminar' };
  // Duración de una pasada: del primer al último clic, más un hueco medio por el último camión
  const durPasada = (f) => {
    const k = Object.keys(f.ids).length;
    return k > 1 ? (f.t1 - f.t0) * k / (k - 1) : 0;
  };
  function apuntarClic(fase, n) {
    const c = store.get('crono', null);
    if (!c || !FASES_CRONO.includes(fase)) return;
    const ahora = Date.now();
    const f = c.fases[fase] || (c.fases[fase] = { t0: ahora, t1: ahora, ids: {} });
    f.t1 = ahora; f.ids[n] = 1;
    store.set('crono', c);
  }
  function cronoPanel() {
    const c = store.get('crono', null);
    const m = store.get('cicloMedido', null);
    if (c) {
      const min = ((Date.now() - c.inicio) / 60000).toFixed(1).replace('.', ',');
      nota(`⏱ <b>Midiendo vuelta</b> (${min} min) · ` + FASES_CRONO.filter((x) => c.fases[x])
        .map((x) => `${NOMBRE_FASE[x]} ${Object.keys(c.fases[x].ids).length}`).join(' · '));
      boton('⏹ Parar y guardar', () => {
        const porFase = {};
        FASES_CRONO.forEach((x) => { if (c.fases[x]) porFase[x] = durPasada(c.fases[x]) / 60000; });
        const trabajo = Object.values(porFase).reduce((a, b) => a + b, 0);
        const real = (Date.now() - c.inicio) / 60000;
        // Sin pasadas apuntadas (p. ej. vuelta hecha con una versión que no las contaba desde el Almacén):
        // se guarda la vuelta entera como trabajo y la pasada de conducir como una cuarta parte
        if (!porFase.Cargado || trabajo <= 0) {
          if (real < 1) { alertaPanel('Falta medir al menos la pasada de conducir: sigue o descarta.'); return; }
          store.set('cicloMedido', { W: real, Td: real / 4, porFase: {}, real, fecha: hoy(), aproximada: true });
          store.set('crono', null); location.reload(); return;
        }
        store.set('cicloMedido', { W: trabajo, Td: porFase.Cargado, porFase, real, fecha: hoy() });
        store.set('crono', null); location.reload();
      });
      boton('✖ Descartar medición', () => { store.set('crono', null); location.reload(); });
    } else {
      if (m) {
        const f1 = (x) => x.toFixed(1).replace('.', ',');
        nota(`⏱ Tu vuelta (${m.fecha}): trabajo <b>${f1(m.W)} min</b> · ` +
          FASES_CRONO.filter((x) => m.porFase[x] != null).map((x) => `${NOMBRE_FASE[x]} ${f1(m.porFase[x])}`).join(' · ') +
          `<br>Vuelta real ${f1(m.real)} min → esperando ~${f1(Math.max(0, m.real - m.W))} min`);
      }
      boton(m ? '⏱ Volver a medir una vuelta' : '⏱ Medir una vuelta', () => {
        store.set('crono', { inicio: Date.now(), fases: {} }); location.reload();
      });
    }
  }
  function alertaPanel(txt) { nota(`<span style="color:#fca5a5">${txt}</span>`); }
  // Minutos que cuenta cada viaje para el €/min según el modo
  function minutosCiclo(km, minutosCamion) {
    const m = store.get('cicloMedido', null);
    if (CFG.modoViajes === 'sesion' && m) {
      // Tu trabajo de la vuelta + lo que esperes porque el viaje tarda más que tu pasada de conducir
      const conduccion = km * CFG.minutosPorKm * CFG.factorConduccion;
      return Math.max(minutosCamion, m.W + Math.max(0, conduccion - m.Td));
    }
    return Math.max(minutosCamion, CFG.minutosRonda || 0);
  }
  function selectorModo() {
    const m = store.get('cicloMedido', null);
    const sesion = CFG.modoViajes === 'sesion' && m;
    nota(sesion ? `Modo <b>sesión</b>: tu vuelta ${m.W.toFixed(1).replace('.', ',')} min + espera según el viaje`
      : `Modo <b>me voy</b>: ${CFG.minutosRonda || 0} min por vuelta` + (CFG.modoViajes === 'sesion' && !m ? ' (aún no hay vuelta medida)' : ''));
    boton(sesion ? '⇄ Cambiar a «me voy»' : '⇄ Cambiar a «sesión»', () => {
      store.set('ajustes', { ...store.get('ajustes', {}), modoViajes: sesion ? 'meVoy' : 'sesion' }); location.reload();
    });
  }

  // ##################### 2. DATOS COMPARTIDOS: flota, neumáticos, contratos, gastos, combustible, edificios, llegadas #####################

  // ===== 2.1 Flota por ciudad: camiones, personal y cargas aceptadas (pocas llamadas, con caché) =====
  // Una carga en estos estados tiene el camión ocupado y lo dejará en su destino; en «Terminación» ya está libre en el garaje
  const EN_CAMINO = ['Cargando', 'Cargado', 'Conduciendo', 'Llegado', 'Descargando', 'Descargado'];
  const espera = (ms) => esperarMs(ms);
  // Tarjeta de un camión en el garaje: «Camión 15.179 0,5 años 100 % Calais € 78.654 Acción: Nada»
  // (los que conducen dicen «En camino» y no traen «Acción»)
  function tarjetaCamion(el) {
    let c = el;
    while (c.parentElement && c.parentElement !== c.ownerDocument.body &&
      (c.parentElement.textContent.replace(/\s+/g, ' ').match(/Camión [\d.]+ [\d,]+ años/g) || []).length <= 1) c = c.parentElement;
    return c;
  }
  function leerCamionesGaraje(doc) {
    const vistos = new Set();
    return [...doc.querySelectorAll('[onclick*="garage_truck"], a[href*="garage_truck"]')].map(tarjetaCamion)
      .filter((c) => !vistos.has(c) && vistos.add(c)).map((c) => {
        const copia = c.cloneNode(true);
        copia.querySelectorAll('script').forEach((x) => x.remove());
        const t = copia.textContent.replace(/\s+/g, ' ');
        // Con temporizador (Repostando, Cargando…) la tarjeta no dice «Acción:», solo la palabra tras el precio
        const loc = (t.match(/% (.+?) €/) || [])[1]?.trim() || '';
        const acc = (t.match(/Acción: (\S+)/) || t.match(/€ [\d.]+ (?!Reparar)(\S+)/) || [])[1] || (loc === 'En camino' ? 'Conduciendo' : '?');
        const enl = c.querySelector('[onclick*="garage_truck"], a[href*="garage_truck"]');
        const tid = ((enl?.getAttribute('onclick') || enl?.getAttribute('href') || '').match(/[?&]t=(\d+)/) || [])[1];
        return { id: (t.match(/Camión ([\d.]+)/) || [])[1], t: tid, loc, acc };
      }).filter((x) => x.id);
  }
  function leerPersonal(doc) {
    const out = [];
    doc.querySelectorAll('table').forEach((tb) => {
      if (!tb.rows.length) return;
      const cab = [...tb.rows[0].cells].map((c) => c.textContent.trim());
      const iL = cab.indexOf('Localización'), iA = cab.indexOf('Acción');
      if (iL < 0 || iA < 0) return;
      [...tb.rows].slice(1).forEach((r) => {
        const c = [...r.cells].map((x) => x.textContent.replace(/\s+/g, ' ').trim());
        const m = (c[1] || '').match(/^(\S+) ([\d.]+)/);
        const e = (r.querySelector('a[href*="employees_select"]')?.getAttribute('href').match(/[?&]e=(\d+)/) || [])[1];
        const energia = num(c.find((x) => /^\d+ ?%$/.test(x)));
        if (m) out.push({ rol: m[1], id: m[2], e, loc: c[iL], acc: c[iA], energia, fila: r });
      });
    });
    return out;
  }
  async function datosFlota(forzar = false) {
    const cache = forzar ? null : store.get('flota.cache', null);
    let camiones, personal, leido;
    if (cache && Date.now() - cache.t < 45 * 1000) ({ camiones, personal } = cache), (leido = cache.t);
    else {
      camiones = []; personal = [];
      for (let p = 1; p <= 20; p++) {
        const nuevos = leerCamionesGaraje(await cargarDoc(`index.php?a=garage&ptrucks=${p}`)).filter((c) => !camiones.some((x) => x.id === c.id));
        if (!nuevos.length) break;
        camiones.push(...nuevos);
      }
      for (let p = 1; p <= 20; p++) {
        // Una petición trae la página p de camioneros y de mozos de almacén a la vez
        const nuevos = leerPersonal(await cargarDoc(`index.php?a=employees&ptruckers=${p}&pwhemployees=${p}`))
          .filter((e) => !personal.some((x) => x.id === e.id)).map(({ fila, ...e }) => e);
        if (!nuevos.length) break;
        personal.push(...nuevos);
      }
      leido = Date.now();
      store.set('flota.cache', { t: leido, camiones, personal });
      store.set('nCamiones', camiones.length);
    }
    const cargas = pagina === 'warehouse' ? leerCargas(document) : leerCargas(await cargarDoc('index.php?a=warehouse'));
    return { camiones, personal, cargas, leido };
  }
  // Por ciudad: camiones libres ahí + los que van de camino, camioneros igual, y cargas aceptadas que salen de ahí
  function balancePorCiudad({ camiones, personal, cargas }, extra = {}) {
    const b = {};
    const de = (x) => (b[x] = b[x] || { aqui: 0, llegan: 0, camioneros: 0, mozos: 0, aceptadas: 0 });
    const cuenta = (estados, campo) => {
      const o = {};
      cargas.filter((c) => estados.includes(c.estado) && c[campo]).forEach((c) => { o[c[campo]] = (o[c[campo]] || 0) + 1; });
      return o;
    };
    // El Almacén manda (se lee al momento); el garaje solo dice dónde está aparcado cada camión.
    // Un camión cargando o cargado sigue aparcado en su origen según el garaje (a veces con acción «Nada»),
    // pero ya está comprometido: no cuenta en el origen, cuenta como «llegando» al destino.
    const saliendo = cuenta(['Cargando', 'Cargado'], 'origen');
    camiones.filter((c) => c.loc && c.loc !== 'En camino').forEach((c) => de(c.loc).aqui++);
    Object.entries(saliendo).forEach(([x, n]) => { if (b[x]) b[x].aqui = Math.max(0, b[x].aqui - n); });
    cargas.filter((c) => ['Cargando', 'Cargado', 'Conduciendo'].includes(c.estado) && c.destino)
      .forEach((c) => { de(c.destino).llegan++; de(c.destino).camioneros++; });
    // Cuadrar con el total de camiones (el garaje puede ir unos segundos por detrás del Almacén):
    const total = camiones.length;
    const suma = () => Object.values(b).reduce((a, v) => a + v.aqui + v.llegan, 0);
    // · Sobran: camiones que el garaje aún ve aparcados pero ya han salido → se quitan de su ciudad de origen
    const salidos = cuenta(['Conduciendo'], 'origen');
    Object.entries(salidos).forEach(([x, n]) => {
      const q = Math.min(suma() - total, n, b[x]?.aqui || 0);
      if (q > 0) b[x].aqui -= q;
    });
    // · Faltan: camiones que ya han llegado pero el garaje aún ve en carretera → a la ciudad de su carga llegada.
    //   Primero donde el garaje ve menos camiones aparcados de los que tiene que haber (llegados + saliendo).
    const llegados = cuenta(['Llegado', 'Descargando', 'Descargado'], 'destino');
    const aparcados = {};
    camiones.filter((c) => c.loc && c.loc !== 'En camino').forEach((c) => { aparcados[c.loc] = (aparcados[c.loc] || 0) + 1; });
    Object.entries(llegados).forEach(([x, n]) => {
      const q = Math.min(total - suma(), Math.max(0, n + (saliendo[x] || 0) - (aparcados[x] || 0)));
      if (q > 0) de(x).aqui += q;
    });
    Object.entries(llegados).sort((p, q) => q[1] - p[1]).forEach(([x, n]) => {
      const q = Math.min(total - suma(), n);
      if (q > 0) de(x).aqui += q;
    });
    personal.filter((e) => e.acc === 'Nada').forEach((e) => { if (e.rol === 'Camionero') de(e.loc).camioneros++; else if (e.rol === 'Empleado') de(e.loc).mozos++; });
    cargas.filter((c) => c.estado === 'Aceptado' && c.origen).forEach((c) => de(c.origen).aceptadas++);
    Object.entries(extra).forEach(([x, n]) => { de(x).aceptadas += n; });
    delete b['En camino'];
    return b;
  }
  function htmlBalance(b) {
    const filas = Object.entries(b).filter(([, v]) => v.aqui + v.llegan + v.aceptadas > 0)
      .sort((x, y) => (y[1].aqui + y[1].llegan) - (x[1].aqui + x[1].llegan));
    if (!filas.length) return 'Sin camiones libres ni cargas aceptadas';
    return filas.map(([x, v]) => {
      const camiones = v.aqui + v.llegan;
      const cupo = Math.min(camiones, v.camioneros) - v.aceptadas;
      const estado = cupo > 0 ? `<span class="lth-ok">puedes coger ${cupo}</span>`
        : cupo === 0 ? '<span class="lth-ok">completo ✓</span>' : `<span class="lth-mal">${-cupo} de más</span>`;
      return `<b>${x}</b>: ${estado}<br><span class="lth-dim">${camiones} camiones (${v.aqui} aquí${v.llegan ? ` + ${v.llegan} llegando` : ''}) · ` +
        `${v.camioneros} camioneros · ${v.aceptadas} aceptadas</span>`;
    }).join('<br>');
  }
  // En Viajes: el balance por ciudad, que se actualiza al aceptar cada viaje sin volver a pedir nada
  let balanceVivo = null; // () => balance por ciudad actual, para el aviso al aceptar
  let avisoAceptar = null; // { firma, t } del último aviso de ciudad completa
  const cupoCiudad = (b, x) => {
    const v = b[x];
    return v ? Math.min(v.aqui + v.llegan, v.camioneros) - v.aceptadas : 0;
  };
  // Remolques por ciudad y tipo, con la misma regla que los camiones: aparcados allí, menos los de cargas que salen
  // de allí y las aceptadas de ese tipo, más los que llegan con carga. Se lee al abrir Viajes (caché de 1 min)
  let remolquesVivo = null; // () => { ciudad: { tipo: n } }
  let distCasaVivo = null;  // distancias a la sede (modo vuelta a casa)
  const remCupo = (x, tipo) => (remolquesVivo ? (remolquesVivo()[x]?.[tipo] || 0) : Infinity);
  // Hueco para un viaje concreto: camión (con camionero) libre en su salida Y remolque libre de su tipo
  const cupoViaje = (b, f) => (f?.tipo ? Math.min(cupoCiudad(b, f.salida), remCupo(f.salida, f.tipo)) : 0);
  const porQueSinCupo = (b, f) => {
    const v = b[f.salida];
    if (!v || v.aqui + v.llegan === 0) return `No tienes camiones en ${f.salida}`;
    if (cupoCiudad(b, f.salida) <= 0) return `${f.salida} ya está completa`;
    return `En ${f.salida} no queda remolque ${f.tipo} libre`;
  };
  // Atenúa los viajes que salen de ciudades sin camiones y, menos, los de ciudades ya completas
  function atenuarViajes() {
    if (!balanceVivo) return;
    const b = balanceVivo();
    listas.forEach((l) => l.filas.forEach(({ r, f }) => {
      if (!f?.salida) return;
      const v = b[f.salida];
      const op = !v || v.aqui + v.llegan === 0 || remCupo(f.salida, f.tipo) <= 0 && cupoCiudad(b, f.salida) > 0 ? '0.35' : cupoViaje(b, f) <= 0 ? '0.6' : '';
      if (r.style.opacity !== op) r.style.opacity = op;
      r.title = op ? porQueSinCupo(b, f) : '';
    }));
  }
  // Bloques de viajes: como cada oferta se acepta una vez por camión, qué deja cada ruta con toda la flota disponible
  // en su ciudad de salida. Ordenadas por €/min (igual que la lista). Clic en una ruta: marcar ese viaje.
  // ===== 2.2 Neumáticos: se apuntan al ver la ficha de una carga con camión (sin llamadas) =====
  function apuntarNeumaticos(texto) {
    const id = (texto.match(/Camión: Camión ([\d.]+)/) || [])[1];
    const pct = num((texto.match(/Neumáticos: (\d+) ?%/) || [])[1]);
    if (!id || !isFinite(pct)) return;
    store.set('neumaticos', { ...store.get('neumaticos', {}), [id]: { pct, t: Date.now() } });
  }
  function marcarNeumaticosGaraje() {
    const vistos = store.get('neumaticos', {});
    const bajos = [];
    document.querySelectorAll('[onclick*="garage_truck"], a[href*="garage_truck"]').forEach((el) => {
      const card = tarjetaCamion(el);
      if (card.querySelector('.lth-neum')) return;
      const id = (card.textContent.match(/Camión ([\d.]+)/) || [])[1];
      const v = id && vistos[id];
      if (!v) return;
      const d = document.createElement('div');
      d.className = 'lth-neum';
      const color = v.pct < 20 ? '#dc2626' : v.pct < 35 ? '#ea580c' : '#16a34a';
      d.style.cssText = `font-size:11px;font-weight:600;color:${color}`;
      const horas = Math.round((Date.now() - v.t) / 3600000);
      d.textContent = `🛞 ${v.pct} %` + (horas ? ` (visto hace ${horas} h)` : '');
      card.appendChild(d);
      if (v.pct < 20) bajos.push(id);
    });
    nota(bajos.length ? `<span class="lth-mal">🛞 ${bajos.length} camión(es) con neumáticos bajo el 20 %</span><br><span class="lth-dim">${bajos.join(', ')}</span>`
      : '<span class="lth-dim">🛞 Neumáticos: se apuntan al asignar camiones a cargas; ninguno bajo el 20 %</span>');
  }


  // ===== 2.3 Contratos activos: se apuntan al visitar Contratos y Servicios (sin llamadas) =====
  // Fila de contrato activo: «Técnicos € 11/hora 6 Técnicos 6 02-12-2026 01:20 20 Horas» o «Electricidad 71 kWh € 2/hora 03-12-2026 09:59 45 Horas»
  const TIPOS_CONTRATO = { contracts: ['Técnicos'], utilities: ['Electricidad', 'Agua'] };
  function guardarContratos() {
    const tipos = TIPOS_CONTRATO[pagina];
    if (!tipos) return;
    const fin = Object.fromEntries(tipos.map((t) => [t, []]));
    document.querySelectorAll('tr').forEach((r) => {
      if (r.querySelector('input[type=radio]')) return; // ofertas, no contratos activos
      const t = r.textContent.replace(/\s+/g, ' ').trim();
      // La columna «Termina» dice las horas que LE QUEDAN (no la duración total)
      const m = t.match(/^(Técnicos|Electricidad|Agua)\b.*?\d{2}-\d{2}-\d{4} \d{2}:\d{2} (\d+) (Horas?|Minutos?)/);
      if (!m || !fin[m[1]]) return;
      fin[m[1]].push(Date.now() + +m[2] * (/^Min/.test(m[3]) ? 60000 : 3600000));
    });
    store.set('contratos', { ...store.get('contratos', {}), ...Object.fromEntries(tipos.map((t) => [t, { fines: fin[t], visto: Date.now() }])) });
  }
  // Avisos en cualquier página: sin técnico (la reparación automática del técnico jefe no funciona) o algo que caduca pronto
  function avisosContratos() {
    const c = store.get('contratos', {});
    const ahora = Date.now();
    const lineas = [];
    const NOMBRE = { 'Técnicos': 'técnicos', Electricidad: 'electricidad', Agua: 'agua' };
    ['Técnicos', 'Electricidad', 'Agua'].forEach((t) => {
      if (!c[t]) return;
      const vivos = c[t].fines.filter((f) => f > ahora);
      if (!vivos.length) {
        lineas.push(`<span class="lth-mal">⚠ Sin contrato de ${NOMBRE[t]}</span>` +
          (t === 'Técnicos' ? '<br><span class="lth-dim">sin al menos 1 técnico, el técnico jefe no repara solo</span>' : ''));
      } else {
        const min = Math.round((Math.max(...vivos) - ahora) / 60000);
        if (min < 60) lineas.push(`<span style="color:#fb923c;font-weight:600">⏳ ${NOMBRE[t][0].toUpperCase() + NOMBRE[t].slice(1)}: el último termina en ${min} min</span>`);
      }
    });
    if (!c['Técnicos']) lineas.push('<span class="lth-dim">Entra una vez en Contratos para vigilar el técnico</span>');
    if (lineas.length) nota(lineas.join('<br>'));
  }


  // ===== 2.4 Gastos fijos al día y beneficio real (de «Resumen financiero»: 1 lectura cada 30 min como mucho) =====
  function leerFijos(doc) {
    const t = doc.body.textContent.replace(/\s+/g, ' ');
    const v = (etq) => { const m = t.match(new RegExp('([+-])€ ?([\\d.]+) ' + etq + ' / día')); return m ? (m[1] === '-' ? -1 : 1) * num(m[2]) : NaN; };
    return { seguro: v('Seguro'), deprec: v('Depreciación'), otro: v('Otro'), t: Date.now() };
  }
  async function fijosDia() {
    if (pagina === 'finance') { const f = leerFijos(document); if (isFinite(f.seguro)) store.set('fijosDia', f); return f; }
    const c = store.get('fijosDia', null);
    if (c && Date.now() - c.t < 30 * 60 * 1000) return c;
    const f = leerFijos(await cargarDoc('index.php?a=finance'));
    if (isFinite(f.seguro)) store.set('fijosDia', f);
    return f;
  }
  async function panelFijos() {
    const caja = nota('Gastos fijos: leyendo…');
    try {
      const f = await fijosDia();
      if (!isFinite(f.seguro)) { caja.textContent = 'No encontré los gastos fijos en el Resumen financiero'; return; }
      const fijos = -(f.seguro + f.deprec + (f.otro || 0)); // en positivo = lo que te cuesta el día
      const n = store.get('nCamiones', 0);
      const ciclo = store.get('ultimoCiclo', null);
      let html = `Gastos fijos al día<br><span class="lth-cifra" style="color:#f87171">${fmt(fijos)} €</span>` +
        `<br><span class="lth-dim">seguro ${fmt(-f.seguro)} · depreciación ${fmt(-f.deprec)} · otros ${f.otro >= 0 ? '+' : ''}${fmt(f.otro)}` +
        (n ? ` · ${fmt(fijos / n)} €/camión` : '') + '</span>';
      if (ciclo && ciclo.cargas) {
        const porViaje = ciclo.neto / ciclo.cargas;
        const ciclosDia = AJ.viajesPorDia;
        const realDia = ciclo.neto * ciclosDia - fijos;
        html += `<br>Un ciclo te deja ~${fmt(ciclo.neto)} € → cubres los fijos con <b>${(fijos / ciclo.neto).toFixed(1).replace('.', ',')}</b> ciclos` +
          `<br>Con ${ciclosDia} ciclos al día: beneficio real ≈ <span class="${realDia >= 0 ? 'lth-ok' : 'lth-mal'}">${fmt(realDia)} €/día</span>`;
        if (n) {
          const coste = CFG.precioCabina + CFG.precioRemolque + CFG.accesorios;
          const netoCamionDia = porViaje * ciclosDia - fijos / n;
          html += `<br><span class="lth-dim">Un camión más (${fmt(coste)} € cabina + remolque + accesorios) se paga en ~${netoCamionDia > 0 ? fmt(coste / netoCamionDia) : '∞'} días, sin contar edificios ni personal</span>`;
        }
      } else html += '<br><span class="lth-dim">Pasa por el Almacén con cargas en curso para comparar con lo que gana un ciclo</span>';
      caja.innerHTML = html;
    } catch (e) { caja.textContent = 'No pude leer el Resumen financiero (mira la consola)'; console.error('[LTH]', e); }
  }


  // ===== 2.5 Combustible de la corporación por país (Edificios de la corporación → Estaciones de servicio) =====
  // Cada fila trae «new ProgressBar('fuel1', 0, 30000, 22388, 22388)»: máximo y litros actuales
  function leerCombustibleCorp(doc) {
    const out = {};
    const tb = [...doc.querySelectorAll('table')].find((t) => /Combustible \(L\)/.test(t.textContent));
    if (!tb) return out;
    [...tb.rows].slice(1).forEach((r) => {
      const pais = r.cells[0]?.textContent.trim();
      // «ProgressBar('fuel7', 0, máximo, en depósito, contando lo que va de camino)»
      const m = (r.cells[1]?.innerHTML || '').match(/ProgressBar\('[^']+',\s*0,\s*(\d+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
      if (pais && m) {
        const litros = Math.round(+m[2]);
        const total = m[3] != null ? Math.round(+m[3]) : litros;
        // Número de país = el de su bandera (el mismo de las banderas de viajes y cargas). Ojo: el «fuelN» de la barra
        // es solo el número de fila y deja de coincidir a partir de Rumanía.
        const id = ((r.cells[0]?.querySelector('img[src*="flags"]')?.getAttribute('src') || '').match(/(\d+)\.png/) || [])[1];
        out[pais] = { id, bandera: true, max: +m[1], litros, enCamino: Math.max(0, total - litros), hueco: +m[1] - total };
      }
    });
    return out;
  }
  async function combustibleCorp(forzar = false) {
    const c = store.get('corpFuel', null);
    const conId = c && Object.values(c.paises || {})[0]?.bandera; // los datos de versiones anteriores traen otro número de país
    if (!forzar && c && conId && Date.now() - c.t < 10 * 60 * 1000) return c;
    const doc = pagina === 'concernbuildings' && /concernfuelstations/.test(location.search)
      ? document : await cargarDoc('index.php?a=concernbuildings&t=concernfuelstations');
    const paises = leerCombustibleCorp(doc);
    if (!Object.keys(paises).length) return c;
    const nuevo = { t: Date.now(), paises };
    store.set('corpFuel', nuevo);
    return nuevo;
  }
  // Una línea fija en el panel de todas las páginas con el depósito de los países vigilados
  async function panelCombustibleCorp() {
    const ajuste = String(CFG.paisesCombustible || '').trim();
    // «auto» (o el antiguo valor por defecto, «España»): los países donde están o estarán tus camiones
    const auto = !ajuste || /^auto$/i.test(ajuste) || ajuste === 'España';
    let vigilar = auto ? [] : ajuste.split(',').map((x) => x.trim()).filter(Boolean);
    if (!auto && !vigilar.length) return;
    const caja = nota('<span class="lth-dim">⛽ Corporación: leyendo…</span>');
    try {
      const c = await combustibleCorp(pagina === 'fuelstation');
      if (!c) { caja.innerHTML = '<span class="lth-dim">⛽ No pude leer el combustible de la corporación</span>'; return; }
      const camiones = {};
      if (auto) {
        let r = store.get('ronda', null);
        if (!r || !r.cargas.some((x) => x.paisOrigen) || Date.now() - r.t > 30 * 60 * 1000) {
          guardarRonda(leerCargas(await cargarDoc('index.php?a=warehouse')));
          r = store.get('ronda', null);
        }
        // Solo las cargas que tienen un camión: cargando o esperando a salir (en el origen), o en ruta,
        // llegadas y descargando (en el destino). Las aceptadas aún no tienen camión y las que están terminando
        // ya lo han soltado: contarlas duplicaba camiones al solaparse dos vueltas.
        const nombre = Object.fromEntries(Object.entries(c.paises).map(([p, v]) => [v.id, p]));
        (r?.cargas || []).forEach((x) => {
          const e = x.estado.replace('✓', '');
          if (!/^(Cargando|Cargado|Conduciendo|Llegado|Descargando|Descargado|\d{2}:)/.test(e)) return;
          const id = /^(Cargando|Cargado)/.test(e) ? x.paisOrigen : x.paisDestino;
          if (nombre[id]) camiones[nombre[id]] = (camiones[nombre[id]] || 0) + 1;
        });
        vigilar = Object.keys(camiones).sort((a, b) => camiones[b] - camiones[a]);
        if (!vigilar.length) { caja.innerHTML = '<span class="lth-dim">⛽ Sin camiones en ruta: nada que vigilar</span>'; return; }
      }
      caja.innerHTML = vigilar.map((p) => {
        const v = c.paises[p];
        if (!v) return `<span class="lth-dim">⛽ ${p}: no aparece en la corporación</span>`;
        const pct = Math.round((v.litros / v.max) * 100);
        const clase = pct < 25 ? 'lth-mal' : pct < 50 ? '' : 'lth-dim';
        const color = pct >= 25 && pct < 50 ? ' style="color:#fb923c;font-weight:600"' : '';
        return `<span class="${clase}"${color}>⛽ Corporación ${p}: ${fmt(v.litros)} / ${fmt(v.max)} L (${pct} %)</span>` +
          (camiones[p] ? ` <span class="lth-dim">· ${camiones[p]} camión(es)</span>` : '') +
          (pct < 25 ? ' <span class="lth-dim">→ rellénalo en Edificios de la corporación</span>' : '');
      }).join('<br>');
    } catch (e) { caja.innerHTML = '<span class="lth-dim">⛽ No pude leer el combustible de la corporación</span>'; console.error('[LTH]', e); }
  }


  // ===== 2.6 Combustible de la corporación en el país de destino (Viajes) =====
  let corpFuelPromesa = null;
  function combustibleEnDestino(celda, idPais) {
    if (celda.querySelector('.lth-dfuel')) return;
    corpFuelPromesa = corpFuelPromesa || combustibleCorp().catch(() => null);
    corpFuelPromesa.then((c) => {
      const v = c && Object.values(c.paises).find((x) => x.id === idPais);
      if (!v || celda.querySelector('.lth-dfuel')) return;
      const pct = Math.round((v.litros / v.max) * 100);
      const d = document.createElement('div');
      d.className = 'lth-dfuel';
      d.style.cssText = `font-size:11px;font-weight:600;color:${pct < 15 ? '#dc2626' : pct < 40 ? '#ea580c' : '#16a34a'}`;
      d.textContent = `⛽ ${pct} %`;
      d.title = `Combustible de la corporación en el país de destino: ${fmt(v.litros)} / ${fmt(v.max)} L` + (pct < 15 ? ' · casi vacía: al repostar allí puede que pagues' : '');
      celda.appendChild(d);
    });
  }

  // ===== 2.7 Edificios: capacidad del garaje y del almacén, para saber cuántos camiones caben de verdad =====
  // Garaje: «Camiones/ Remolques 80 / 80» (un camión ocupa 2: él y su remolque). Almacén: «Cargas 38 / 80».
  // Cada nivel da 2 plazas y cuesta lo del siguiente nivel; el precio sube de nivel en nivel (garaje 10.000 × nivel, almacén 5.000 × nivel).
  function leerEdificios(doc) {
    // Texto con un espacio entre cada trozo (en una página leída en segundo plano no hay saltos de línea entre celdas)
    const trozos = [];
    const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(w.currentNode.parentNode.nodeName)) trozos.push(w.currentNode.nodeValue);
    const t = trozos.join(' ').replace(/\s+/g, ' ');
    const ed = (nombre, etiqueta) => {
      const i = t.indexOf(nombre + ' Nivel');
      if (i < 0) return null;
      const seg = t.slice(i, i + 700).replace(/\s+/g, ' ');
      const nivel = num((seg.match(/Nivel (\d+)/) || [])[1]);
      const cuesta = num((seg.match(/Dinero \+ € ?([\d.]+) - [−-] € ?([\d.]+)/) || [])[2]);
      const m = seg.match(new RegExp(etiqueta + ' [−-] \\d+ (\\d+) / (\\d+)'));
      return isFinite(nivel) && isFinite(cuesta) && m ? { nivel, cuesta, usado: +m[1], cap: +m[2] } : null;
    };
    return { garaje: ed('Garaje', 'Camiones/ ?Remolques'), almacen: ed('Almacén', 'Cargas') };
  }
  async function edificios() {
    if (pagina === 'properties') {
      const e = leerEdificios(document);
      if (e.garaje && e.almacen) store.set('edificios', { ...e, t: Date.now() });
      return e;
    }
    const c = store.get('edificios', null);
    if (c && Date.now() - c.t < 30 * 60 * 1000) return c;
    const e = leerEdificios(await cargarDoc('index.php?a=properties'));
    if (e.garaje && e.almacen) store.set('edificios', { ...e, t: Date.now() });
    return e;
  }
  // Cuántos camiones puedes comprar de verdad: cada uno con sus niveles de garaje y almacén si no queda hueco
  function planCompra(dinero, ed) {
    const vehiculo = CFG.precioCabina + CFG.precioRemolque + CFG.accesorios + 2 * CFG.empleado;
    const g = { ...ed.garaje }, a = { ...ed.almacen };
    const pasoG = g.cuesta / (g.nivel + 1), pasoA = a.cuesta / (a.nivel + 1); // precio por nivel
    let camiones = Math.floor(g.usado / 2), n = 0, gastado = 0, nivelesG = 0, nivelesA = 0;
    for (;;) {
      let coste = vehiculo, ng = 0, na = 0;
      while (g.cap + 2 * ng < 2 * (camiones + 1)) { coste += pasoG * (g.nivel + 1 + ng); ng++; }
      while (a.cap + 2 * na < 2 * (camiones + 1)) { coste += pasoA * (a.nivel + 1 + na); na++; }
      if (gastado + coste > dinero) break;
      gastado += coste; n++; camiones++;
      g.nivel += ng; g.cap += 2 * ng; a.nivel += na; a.cap += 2 * na; nivelesG += ng; nivelesA += na;
      if (n > 200) break;
    }
    const primero = vehiculo + (ed.garaje.cap >= 2 * (Math.floor(ed.garaje.usado / 2) + 1) ? 0 : ed.garaje.cuesta) +
      (ed.almacen.cap >= 2 * (Math.floor(ed.garaje.usado / 2) + 1) ? 0 : ed.almacen.cuesta);
    return { n, gastado, nivelesG, nivelesA, vehiculo, primero, huecosGaraje: Math.floor((ed.garaje.cap - ed.garaje.usado) / 2) };
  }


  // Panel plegado en una línea: llegada, avisos en rojo y lo que espera el Espacio
  function resumenPlegado() {
    const partes = ['▸ LTH'];
    const l = store.get('llegadas', null);
    const ahora = Date.now();
    if (l) partes.push(ahora < l.t0 ? `⏳ ${mmss(l.t0 - ahora)}` : ahora < l.t1 ? `🚚 ${mmss(l.t1 - ahora)}` : '✅ llegados');
    const avisos = document.querySelectorAll('#lth-panel .lth-mal').length;
    if (avisos) partes.push(`⚠ ${avisos}`);
    return partes.join(' · ') + ' (H)';
  }
  // ===== 2.8 Llegadas: cuenta atrás en la pestaña y aviso cuando llegan los camiones =====
  // Se apunta al pasar por el Almacén: cada carga «Conduciendo» trae lo que le falta (temporizador del juego).
  function apuntarLlegadas(cargas) {
    const ahora = Date.now();
    const llegan = cargas.filter((c) => c.estado === 'Conduciendo').map((c) => {
      const html = c.fila.innerHTML;
      const seg = +((html.match(/new \w*Timer\(\s*(\d+)/) || [])[1] || NaN);
      const m = c.fila.textContent.match(/(\d{2}):(\d{2}):(\d{2})/);
      const s = isFinite(seg) ? seg : m ? (+m[1] * 3600 + +m[2] * 60 + +m[3]) : NaN;
      return isFinite(s) ? { t: ahora + s * 1000, destino: c.destino } : null;
    }).filter(Boolean);
    if (!llegan.length) {
      // Nada en carretera: si ya habían llegado, se limpia la cuenta atrás
      const prev = store.get('llegadas', null);
      if (prev && prev.t1 < ahora) store.set('llegadas', null);
      return;
    }
    const t0 = Math.min(...llegan.map((x) => x.t)), t1 = Math.max(...llegan.map((x) => x.t));
    const destinos = [...new Set(llegan.map((x) => x.destino).filter(Boolean))];
    const prev = store.get('llegadas', null);
    // Si es la misma tanda, se conserva qué avisos ya se dieron
    const misma = prev && Math.abs(prev.t1 - t1) < 90 * 1000;
    store.set('llegadas', { t0, t1, n: llegan.length, destinos, avisadoPrimero: misma && prev.avisadoPrimero, avisadoTodos: misma && prev.avisadoTodos });
  }
  const mmss = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(x).padStart(2, '0')}`;
  };
  function pitido() {
    if (!CFG.sonidoLlegada) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.15, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.2);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.22);
      });
    } catch (e) { /* sin sonido */ }
  }
  function avisar(titulo, texto) {
    pitido();
    if (!CFG.avisoLlegada) return;
    try {
      if (typeof GM_notification === 'function') GM_notification({ title: titulo, text: texto, timeout: 15000, onclick: () => { window.focus(); location.href = 'index.php?a=warehouse'; } });
    } catch (e) { console.error('[LTH]', e); }
  }
  // Cada segundo: título de la pestaña y avisos (una sola pestaña avisa: se marca en Tampermonkey)
  function vigilarLlegadas() {
    const original = document.title;
    const tic = () => {
      const tt = document.getElementById('lth-titulo');
      if (tt && store.get('panelPlegado', false)) tt.textContent = resumenPlegado();
      const l = store.get('llegadas', null);
      if (!l) { if (document.title !== original) document.title = original; return; }
      const ahora = Date.now();
      const dest = l.destinos.length === 1 ? ` a ${l.destinos[0]}` : '';
      if (ahora < l.t0) document.title = `⏳ ${mmss(l.t0 - ahora)}${l.t1 - l.t0 > 60000 ? `–${mmss(l.t1 - ahora)}` : ''} · ${original}`;
      else if (ahora < l.t1) document.title = `🚚 llegando (${mmss(l.t1 - ahora)}) · ${original}`;
      else document.title = `✅ Llegados · ${original}`;
      if (ahora >= l.t0 && !l.avisadoPrimero && l.t1 - l.t0 > 60000) {
        store.set('llegadas', { ...l, avisadoPrimero: true });
        avisar('LogiTycoon: primeros camiones', `Empiezan a llegar${dest}. El último, en ${mmss(l.t1 - ahora)}.`);
      }
      if (ahora >= l.t1 && !store.get('llegadas', {}).avisadoTodos) {
        store.set('llegadas', { ...store.get('llegadas', l), avisadoTodos: true, avisadoPrimero: true });
        avisar('LogiTycoon: camiones llegados', `Han llegado los ${l.n} camiones${dest}.`);
      }
    };
    tic();
    setInterval(tic, 1000);
  }


  // ##################### 3. VIAJES: rentabilidad, selección y rutas #####################

  // ===== 3.1 Viajes: neto y €/min dentro de la celda de ganancias =====
  const viajesVistos = [];

  function mejorarViajes() {
    document.querySelectorAll('table').forEach((tb) => {
      if (!tb.rows.length || tb.dataset.lth) return;
      const cab = [...tb.rows[0].cells].map((c) => c.textContent.trim());
      const iG = cab.findIndex((h) => /Ganancias/i.test(h));
      const iD = cab.findIndex((h) => /Distancia/i.test(h));
      if (iG < 0 || iD < 0) return;
      const iS = cab.findIndex((h) => /Salida/i.test(h));
      const iDe = cab.findIndex((h) => /Destino/i.test(h));
      const iT = cab.findIndex((h) => /Tipo/i.test(h));
      tb.dataset.lth = '1';

      const filas = [];
      [...tb.rows].slice(1).forEach((r) => {
        if (r.cells.length <= Math.max(iG, iD)) return;
        const pago = num(r.cells[iG].textContent);
        const km = num(r.cells[iD].textContent);
        if (!isFinite(pago) || !isFinite(km)) return;
        const costeKm = CFG.combustibleEurL / CFG.kmPorLitro + mantKm() + CFG.camioneroEurKm;
        const neto = pago - km * costeKm - CFG.fijoPorViaje;
        const minutos = CFG.minutosFijos * CFG.factorAcciones + km * CFG.minutosPorKm * CFG.factorConduccion;
        // El camión no vuelve a salir hasta que pases por él: cuenta lo que tarde más, el viaje o tu vuelta
        const porMin = neto / minutosCiclo(km, minutos);
        const info = document.createElement('div');
        info.style.cssText = 'font-size:11px;color:#16a34a;white-space:nowrap';
        info.textContent = `${fmt(neto)} · ${fmt(porMin)}/min`;
        info.title = `Neto estimado ${fmt(neto)} € · ${fmt(porMin)} €/min · camión ocupado ${minutos.toFixed(1)} min · ${(pago / km).toFixed(2)} €/km`;
        r.cells[iG].appendChild(info);
        const txt = (i) => (i >= 0 ? r.cells[i].textContent.trim() : '');
        filas.push({ r, salida: txt(iS), destino: txt(iDe), tipo: txt(iT), km, pago, neto, minutos, porMin });
        // País del destino = número de su bandera (el mismo que el de la estación de la corporación)
        const banderaDestino = (r.cells[iDe]?.querySelector('img')?.getAttribute('src') || '').match(/(\d+)\.png/)?.[1];
        if (banderaDestino && iDe >= 0) combustibleEnDestino(r.cells[iDe], banderaDestino);
      });

      filas.sort((a, b) => b.porMin - a.porMin)
        .slice(0, CFG.resaltarTop)
        .forEach((f, i) => { f.r.style.background = ['#bbf7d0', '#dcfce7', '#f0fdf4'][i]; });
      viajesVistos.push(...filas);
      if (tb.querySelector('input[type=radio]')) prepararSeleccion(tb, filas);
    });
  }

  // Selección de viaje: el mejor junto al botón, clic en toda la fila, y el viaje elegido se recuerda
  // para aceptarlo una y otra vez con Espacio. El juego acepta en segundo plano y luego desmarca todo,
  // así que el script vuelve a marcar el mismo viaje en la misma lista (izquierda o derecha).
  const firma = (f) => `${f.salida}|${f.destino}|${f.tipo}|${f.km}|${f.pago}`;
  const listas = []; // una por formulario con viajes: { form, filas: [{ radio, r, f }] }
  let tecladoViajesListo = false;

  function prepararSeleccion(tb, filas) {
    const form = tb.closest('form');
    if (!form) return;
    const cuerpo = filas[0]?.r.parentElement;
    if (cuerpo && CFG.ordenViajes !== 'original') {
      const orden = [...filas].sort((a, b) => (CFG.ordenViajes === 'mejorAbajo' ? a.porMin - b.porMin : b.porMin - a.porMin));
      orden.forEach((f) => cuerpo.appendChild(f.r));
    }
    const lista = {
      form,
      filas: [...tb.querySelectorAll('input[type=radio]')].map((radio) => {
        const r = radio.closest('tr');
        return { radio, r, f: filas.find((x) => x.r === r) };
      }),
    };
    listas.push(lista);
    setTimeout(() => { atenuarViajes(); bloquesViajes(); }, 0);
    lista.filas.forEach(({ radio, r }) => {
      r.style.cursor = 'pointer';
      // El juego ya marca la opción al hacer clic en la fila; aquí solo se recuerda y se recuadra
      r.addEventListener('click', () => setTimeout(() => { radio.checked = true; elegir(lista, radio); }, 0));
      radio.addEventListener('change', () => elegir(lista, radio));
    });
    restaurarSeleccion();
    if (!tecladoViajesListo) {
      tecladoViajesListo = true;
      nota('<b>Espacio</b> / <b>Intro</b>: aceptar el viaje marcado (se vuelve a marcar solo)<br><b>↑ ↓</b>: cambiar de viaje en esa lista · clic en cualquier parte de la fila');
      document.addEventListener('keydown', teclaViajes);
    }
  }

  function elegir(lista, radio) {
    const x = lista.filas.find((y) => y.radio === radio);
    store.set('viajeElegido', { form: lista.form.id, valor: radio.value, firma: x?.f ? firma(x.f) : '' });
    pintarSeleccion();
  }

  function pintarSeleccion() {
    const g = store.get('viajeElegido', null);
    listas.forEach((l) => l.filas.forEach(({ radio, r }) => {
      r.style.outline = g && l.form.id === g.form && radio.value === g.valor ? '3px solid #3b82f6' : '';
    }));
  }

  function restaurarSeleccion() {
    const g = store.get('viajeElegido', null);
    if (!g) return pintarSeleccion();
    const l = listas.find((x) => x.form.id === g.form);
    const x = l && (l.filas.find((y) => y.radio.value === g.valor) || l.filas.find((y) => y.f && firma(y.f) === g.firma));
    if (x) {
      x.radio.checked = true;
      x.r.classList.add('clicked');
      if (x.radio.value !== g.valor) store.set('viajeElegido', { ...g, valor: x.radio.value });
    }
    pintarSeleccion();
  }

  function teclaViajes(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (/input|textarea|select/i.test(e.target.tagName) && e.target.type !== 'radio') return;
    const g = store.get('viajeElegido', null);
    const l = g && listas.find((x) => x.form.id === g.form);
    if (!l) return;
    const i = l.filas.findIndex((x) => x.radio.value === g.valor);
    if (e.code === 'Space' || e.key === 'Enter') {
      if (i < 0) return;
      // ¿La salida tiene hueco para este viaje? Si no, el Espacio avisa y no acepta (solo Enter, tras el aviso)
      const f = l.filas[i].f;
      const recienAvisado = avisoAceptar && avisoAceptar.firma === g.firma && Date.now() - avisoAceptar.t < 5000;
      // Completo: ningún viaje de la lista tiene camión y remolque de su tipo libres en su salida
      const todoCompleto = balanceVivo && listas.every((ll) => ll.filas.every((y) => !y.f?.salida || cupoViaje(balanceVivo(), y.f) <= 0));
      // Ronda encadenada: si no queda cupo en ninguna ciudad, el segundo Espacio lleva al Almacén (Enter acepta igualmente)
      if (todoCompleto && recienAvisado && e.code === 'Space') { e.preventDefault(); location.href = 'index.php?a=warehouse'; return; }
      // Sin hueco (camión y remolque de su tipo libres en la salida): el Espacio NUNCA acepta. Antes, un segundo
      // Espacio en 5 s aceptaba igualmente, y pulsando seguido se aceptaban viajes sin fin (uno avisaba, otro
      // aceptaba). Ahora solo Enter, después del aviso, acepta a propósito uno de más
      const forzar = e.key === 'Enter' && recienAvisado;
      if (balanceVivo && f?.salida && cupoViaje(balanceVivo(), f) <= 0 && !forzar) {
        e.preventDefault();
        if (recienAvisado && e.code === 'Space') return; // ya avisado: el Espacio repetido no hace nada
        avisoAceptar = { firma: g.firma, t: Date.now() };
        const caja = document.getElementById('lth-aviso-viaje') || Object.assign(nota(''), { id: 'lth-aviso-viaje' });
        caja.innerHTML = todoCompleto
          ? '<span class="lth-ok">Bloque completo ✓</span> · <b>Espacio</b>: ir al Almacén a cargar · <b>Enter</b>: aceptar este igualmente'
          : `<span class="lth-mal">⚠ ${porQueSinCupo(balanceVivo(), f)}: no lo acepto</span>` +
            '<br><span class="lth-dim">Si de verdad lo quieres: <b>Enter</b> en 5 s para aceptarlo igualmente</span>';
        setTimeout(() => { if (Date.now() - avisoAceptar.t >= 5000) caja.innerHTML = ''; }, 5100);
        return e.preventDefault();
      }
      l.filas[i].radio.checked = true;
      const btn = l.form.querySelector('[type=submit]');
      if (!btn || btn.disabled) return e.preventDefault();
      // Tras la respuesta del juego (que desmarca todo), se vuelve a marcar el mismo viaje
      if (W.jQuery) W.jQuery(W.document).one('ajaxComplete', () => setTimeout(restaurarSeleccion, 50));
      setTimeout(restaurarSeleccion, 2500);
      btn.click();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const n = l.filas.length;
      const j = i < 0 ? (e.key === 'ArrowUp' ? n - 1 : 0) : (i + (e.key === 'ArrowUp' ? -1 : 1) + n) % n;
      l.filas.forEach((x) => x.r.classList.remove('clicked'));
      l.filas[j].radio.checked = true;
      l.filas[j].r.classList.add('clicked');
      elegir(l, l.filas[j].radio);
    } else return;
    e.preventDefault();
  }

  function exportarViajes() {
    const cab = 'fecha;salida;destino;tipo;km;pago;neto_est;minutos_camion;eur_min_est';
    const lineas = viajesVistos.map((f) => [hoy(), f.salida, f.destino, f.tipo, f.km, f.pago,
      Math.round(f.neto), f.minutos.toFixed(1).replace('.', ','), Math.round(f.porMin)].join(';'));
    copiar([cab, ...lineas].join('\n'), `viajes_${hoy()}.csv`);
  }

  // Resumen por tipo de carga (útil en «Todos los viajes», donde salen los 9 tipos)
  function resumenPorTipo() {
    const por = {};
    viajesVistos.forEach((f) => {
      const t = f.tipo || '?';
      if (!por[t] || f.porMin > por[t].porMin) por[t] = f;
    });
    const filas = Object.entries(por).sort((a, b) => b[1].porMin - a[1].porMin);
    if (!filas.length) return;
    nota('<b>Mejor viaje por tipo (€/min)</b><br>' + filas.map(([t, f]) =>
      `${t}: ${fmt(f.porMin)} · ${f.destino} ${fmt(f.km)} km`).join('<br>'));
  }

  // ===== 3.2 Ruta de vuelta a casa: encadenar viajes hasta la sede =====
  // «Todos los viajes» enseña, por ciudad, los viajes que salen de ella (6 por tipo, se renuevan cada ~90 min)
  // y cada uno se puede aceptar tantas veces como camiones. Se busca la cadena más corta en tramos hasta la sede.
  const netoViaje = (pago, km) => pago - km * (CFG.combustibleEurL / CFG.kmPorLitro + mantKm() + CFG.camioneroEurKm) - CFG.fijoPorViaje;
  const normCiudad = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  // Ciudades de un país (nombre → id), guardadas para siempre
  async function ciudadesDePais(pais) {
    const todas = store.get('ciudades', {});
    if (todas[pais]) return todas[pais];
    const doc = await cargarDoc(`index.php?a=trips_all&t=${pais}`);
    const out = {};
    doc.querySelectorAll(`a[href*="a=trips_all&t=${pais}&city="]`).forEach((a) => {
      out[normCiudad(a.textContent)] = { id: (a.getAttribute('href').match(/city=(\d+)/) || [])[1], nombre: a.textContent.trim() };
    });
    if (Object.keys(out).length) store.set('ciudades', { ...store.get('ciudades', {}), [pais]: out });
    return out;
  }
  // País de una ciudad por su nombre: primero lo ya visto; si no, se buscan los países (una vez)
  async function paisDeCiudad(nombre) {
    const k = normCiudad(nombre);
    const vistos = store.get('ciudades', {});
    for (const [p, cs] of Object.entries(vistos)) if (cs[k]) return p;
    const portada = await cargarDoc('index.php?a=trips_all');
    const paises = [...new Set([...portada.querySelectorAll('a[href*="a=trips_all&t="]')].map((a) => (a.getAttribute('href').match(/t=(\d+)/) || [])[1]).filter(Boolean))];
    for (const p of paises) {
      if (vistos[p]) continue;
      const cs = await ciudadesDePais(p);
      if (cs[k]) return p;
    }
    return null;
  }
  // Viajes que salen de una ciudad (guardados 30 min)
  async function viajesDesde(nombre, pais) {
    const clave = `${pais}|${normCiudad(nombre)}`;
    const cache = store.get('viajesCiudad', {});
    // (las guardadas por versiones antiguas no traen el id del viaje: se vuelven a leer)
    if (cache[clave] && Date.now() - cache[clave].t < 30 * 60 * 1000 && cache[clave].viajes.every((v) => 'id' in v)) return cache[clave].viajes;
    const c = (await ciudadesDePais(pais))[normCiudad(nombre)];
    if (!c) return [];
    const doc = await cargarDoc(`index.php?a=trips_all&t=${pais}&city=${c.id}`);
    const viajes = [...doc.querySelectorAll('tr.selectable-trip, tr')].filter((r) => r.querySelector('input[name="freight[]"]')).map((r) => {
      const celdas = [...r.cells];
      const conBandera = celdas.find((x) => x.querySelector('img[src*="flags"]'));
      return {
        id: r.querySelector('input[name="freight[]"]')?.value || null,
        pago: num(celdas[1]?.textContent),
        destino: conBandera?.textContent.trim() || '',
        pais: ((conBandera?.querySelector('img[src*="flags"]')?.getAttribute('src') || '').match(/(\d+)\.png/) || [])[1],
        km: num((r.textContent.match(/([\d.]+) km/) || [])[1]),
        tipo: celdas[celdas.length - 1]?.textContent.trim() || '',
      };
    }).filter((v) => v.destino && isFinite(v.km));
    const nuevo = Object.fromEntries(Object.entries(cache).filter(([, v]) => Date.now() - v.t < 30 * 60 * 1000));
    nuevo[clave] = { t: Date.now(), viajes };
    store.set('viajesCiudad', nuevo);
    aprenderKm(viajes.map((v) => ({ salida: nombre, destino: v.destino, km: v.km })));
    return viajes;
  }
  // Búsqueda: primero las ciudades que, según los viajes que salen de casa, están más cerca de casa
  const rutaACasa = (origen, tipo, aviso) => rutaA(CFG.ciudadSede, origen, tipo, aviso);
  async function rutaA(casa, origen, tipo, aviso, estimador = null) {
    aviso(`buscando dónde está ${casa}…`);
    const paisCasa = await paisDeCiudad(casa);
    if (!paisCasa) return { error: `No encuentro la ciudad «${casa}» en el juego (revisa el nombre)` };
    if (normCiudad(origen.nombre) === normCiudad(casa)) return { tramos: [], lecturas: 0 };
    const paisOrigen = origen.pais || await paisDeCiudad(origen.nombre);
    if (!paisOrigen) return { error: `No encuentro la ciudad «${origen.nombre}»` };
    aviso(`leyendo distancias desde ${casa}…`);
    // Distancia aproximada a casa = km de los viajes que salen de casa hacia esa ciudad (la carretera es la misma)
    const dist = { [normCiudad(casa)]: 0 };
    (await viajesDesde(casa, paisCasa)).forEach((v) => { const k = normCiudad(v.destino); dist[k] = Math.min(dist[k] ?? Infinity, v.km); });
    const estimar = (nombre, pais) => estimador?.(nombre) ?? dist[normCiudad(nombre)] ?? (pais === paisCasa ? 600 : 2500);
    const cola = [{ nombre: origen.nombre, pais: paisOrigen, tramos: [], est: estimar(origen.nombre, paisOrigen) }];
    const vistas = new Set();
    let lecturas = 0;
    while (cola.length && lecturas < 15) {
      cola.sort((a, b) => a.tramos.length * 300 + a.est - (b.tramos.length * 300 + b.est));
      const n = cola.shift();
      const k = normCiudad(n.nombre);
      if (vistas.has(k)) continue;
      vistas.add(k);
      aviso(`mirando viajes desde ${n.nombre}… (${lecturas + 1})`);
      lecturas++;
      const viajes = (await viajesDesde(n.nombre, n.pais)).filter((v) => v.tipo === tipo);
      const directo = viajes.filter((v) => normCiudad(v.destino) === normCiudad(casa)).sort((a, b) => b.pago - a.pago)[0];
      if (directo) return { tramos: [...n.tramos, { salida: n.nombre, ...directo }], lecturas };
      if (n.tramos.length >= 3) continue;
      viajes.forEach((v) => {
        if (vistas.has(normCiudad(v.destino))) return;
        cola.push({ nombre: v.destino, pais: v.pais, tramos: [...n.tramos, { salida: n.nombre, ...v }], est: estimar(v.destino, v.pais) });
      });
    }
    return { error: `No he encontrado ruta a ${casa} en ${lecturas} ciudades (prueba más tarde: los viajes se renuevan cada ~90 min)` };
  }
  // ===== Vuelta a casa de toda la flota (modo, tecla C en el Almacén) =====
  // Cada camión que queda libre coge el viaje que más lo acerca a la sede (directo si lo hay), cobrando por el
  // camino. Distancia a casa = km de los viajes que salen de casa hacia esa ciudad; se van acumulando para siempre
  // (las distancias no cambian). Ciudad sin dato: la del país más cercano a casa que se conozca, +150 km.
  const modoCasa = () => store.get('modoCasa', false);
  const paisConocido = (nombre) => {
    const k = normCiudad(nombre);
    for (const [p, cs] of Object.entries(store.get('ciudades', {}))) if (cs[k]) return p;
    return null;
  };
  // Mapa de carreteras aprendido: cada viaje visto (aquí o en «Todos los viajes») deja los km entre dos ciudades.
  // No cuesta lecturas: se apunta lo que ya se lee. Se guarda para siempre (las distancias no cambian)
  function aprenderKm(viajes) {
    const g = store.get('grafoKm', {});
    let nuevos = 0;
    viajes.forEach((v) => {
      const a = normCiudad(v.salida), b = normCiudad(v.destino);
      if (!a || !b || a === b || !(v.km > 0)) return;
      [[a, b], [b, a]].forEach(([x, y]) => { g[x] = g[x] || {}; if (!(g[x][y] <= v.km)) { g[x][y] = v.km; nuevos++; } });
    });
    if (nuevos) store.set('grafoKm', g);
  }
  // Distancia a casa por carretera: el camino más corto en el mapa aprendido (Dijkstra)
  function kmDesdeCasaPorGrafo() {
    const g = store.get('grafoKm', {});
    const casa = normCiudad(CFG.ciudadSede);
    const d = { [casa]: 0 };
    const hechos = new Set();
    for (;;) {
      let u = null;
      for (const k in d) if (!hechos.has(k) && (u === null || d[k] < d[u])) u = k;
      if (u === null) break;
      hechos.add(u);
      Object.entries(g[u] || {}).forEach(([w, km]) => { if (d[u] + km < (d[w] ?? Infinity)) d[w] = d[u] + km; });
    }
    return d;
  }
  // Coordenadas reales de las ciudades: el mapa de Inicio del juego las carga de un archivo público (por id de
  // ciudad, el mismo id de «Todos los viajes»). Se guardan para siempre. Para saber el id de cada ciudad hace falta
  // la lista de ciudades de cada país: se completa una sola vez (una lectura por país que falte)
  async function coordenadasCiudades() {
    const guardadas = store.get('coordsNombre', null);
    if (guardadas && Object.keys(guardadas).length > 100) return guardadas;
    const geo = await fetch('assets/extra/geojson/ignore/eu-cities.geojson?v=3', { credentials: 'same-origin' }).then((r) => r.json());
    const porId = {};
    (geo.features || []).forEach((f) => { const [lng, lat] = f.geometry?.coordinates || []; if (f.properties?.id && isFinite(lat)) porId[f.properties.id] = [lat, lng]; });
    const portada = await cargarDoc('index.php?a=trips_all');
    const paises = [...new Set([...portada.querySelectorAll('a[href*="a=trips_all&t="]')].map((a) => (a.getAttribute('href').match(/t=(\d+)/) || [])[1]).filter(Boolean))];
    const porNombre = {};
    for (const p of paises) {
      const cs = await ciudadesDePais(p);
      Object.entries(cs).forEach(([k, c]) => { if (porId[c.id]) porNombre[k] = porId[c.id]; });
    }
    if (Object.keys(porNombre).length > 50) store.set('coordsNombre', porNombre);
    return porNombre;
  }
  // Distancia por carretera aproximada entre dos puntos: en línea recta × 1,25
  const kmEntre = ([la1, lo1], [la2, lo2]) => {
    const r = Math.PI / 180;
    const a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
    return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)) * 1.25);
  };
  // Una vez: los viajes que salen de casa y las coordenadas; después, nada que leer
  let casaLeida = null;
  async function distanciasACasa() {
    if (!casaLeida) {
      casaLeida = (async () => {
        const pais = await paisDeCiudad(CFG.ciudadSede);
        if (pais) await viajesDesde(CFG.ciudadSede, pais);
        try { return await coordenadasCiudades(); } catch (e) { console.error('[LTH]', e); return {}; }
      })().catch((e) => { casaLeida = null; throw e; });
    }
    const geo = await casaLeida;
    const d = kmDesdeCasaPorGrafo();
    const porPais = {};
    Object.entries(d).forEach(([k, km]) => { const p = paisConocido(k); if (p) porPais[p] = Math.min(porPais[p] ?? Infinity, km); });
    return { d, porPais, geo, casa: geo[normCiudad(CFG.ciudadSede)] };
  }
  // Primero la geografía real (si se conocen las coordenadas); si no, el mapa aprendido; si no, el país
  const kmACasa = (D, nombre) => {
    const k = normCiudad(nombre);
    if (D.casa && D.geo?.[k]) return kmEntre(D.casa, D.geo[k]);
    if (D.d[k] != null) return D.d[k];
    const p = paisConocido(nombre);
    return p && D.porPais[p] != null ? D.porPais[p] + 150 : null;
  };
  // De los viajes que salen de una ciudad: directo a casa (el que más paga); si no, el que más acerca y, entre los
  // que acercan parecido (±150 km), el que más paga. Nunca uno que aleje o deje igual.
  function viajeHaciaCasa(viajes, salida, D) {
    const casa = normCiudad(CFG.ciudadSede);
    const directo = viajes.filter((v) => normCiudad(v.destino) === casa).sort((a, b) => b.neto - a.neto)[0];
    if (directo) return { v: directo, txt: `🏠 directo a ${CFG.ciudadSede}` };
    const dX = kmACasa(D, salida);
    const cands = viajes.map((v) => ({ v, dD: kmACasa(D, v.destino) })).filter((x) => x.dD != null && (dX == null || x.dD < dX - Math.min(100, dX * 0.1)));
    if (!cands.length) return null;
    const mejorD = Math.min(...cands.map((x) => x.dD));
    const top = cands.filter((x) => x.dD <= mejorD + 150).sort((a, b) => b.v.neto - a.v.neto)[0];
    return { v: top.v, txt: `🏠 acerca a ${CFG.ciudadSede}: ${dX == null ? '?' : fmt(dX)} → ${fmt(top.dD)} km` };
  }
  // Cuando no hay viaje que acerque (o ya se está cerca de casa): buscar una cadena de hasta 3 viajes que llegue a
  // casa, aunque el primero aleje un poco, y coger su primer tramo. Usa «Todos los viajes» de cada ciudad (una
  // lectura por ciudad, guardada 30 min; como mucho 15) y se recuerda 10 min por ciudad y tipo de remolque
  const rutasCasa = {};
  async function primerTramoACasa(ciudad, tipo, D, aviso = () => {}) {
    const clave = `${normCiudad(ciudad)}|${tipo}`;
    const c = rutasCasa[clave];
    if (c && Date.now() - c.t < 10 * 60 * 1000) return c.r;
    const r = await rutaA(CFG.ciudadSede, { nombre: ciudad }, tipo, aviso, (nombre) => kmACasa(D, nombre));
    const t = !r.error && r.tramos?.[0];
    const res = t && t.id ? {
      v: { ...t, salida: ciudad, tipo, neto: netoViaje(t.pago, t.km) },
      txt: `🏠 ruta a ${CFG.ciudadSede} en ${r.tramos.length} viaje(s): ${[ciudad, ...r.tramos.map((x) => x.destino)].join(' → ')}`,
      tramos: r.tramos,
    } : null;
    rutasCasa[clave] = { t: Date.now(), r: res };
    return res;
  }
  // Distancia desde una ciudad a las demás: los km de los viajes que salen de ella (la carretera es la misma).
  // Una lectura por ciudad (guardada 30 min).
  async function distanciasDesde(ciudad) {
    const pais = await paisDeCiudad(ciudad);
    if (!pais) return {};
    const d = {};
    (await viajesDesde(ciudad, pais)).forEach((v) => { const k = normCiudad(v.destino); d[k] = Math.min(d[k] ?? Infinity, v.km); });
    return d;
  }
  // Remolques del garaje: tipo (por la imagen trailers/N.jpg, N = tipo de carga) y dónde están
  async function tiposDeCarga() {
    const g = store.get('tiposCarga', null);
    if (g && Object.keys(g).length > 3) return g;
    const doc = await cargarDoc('index.php?a=trips_all&t=7');
    const m = {};
    doc.querySelectorAll('img[src*="freighttypes/"]').forEach((i) => {
      const n = (i.getAttribute('src').match(/freighttypes\/(\d+)/) || [])[1];
      const nombre = i.parentElement?.textContent.trim();
      if (n && nombre) m[n] = nombre;
    });
    store.set('tiposCarga', m);
    return m;
  }
  async function remolquesFlota(forzar = false) {
    const c = store.get('remolques.cache', null);
    if (!forzar && c && Date.now() - c.t < 60 * 1000) return c.lista;
    const tipos = await tiposDeCarga();
    const lista = [];
    for (let p = 1; p <= 30; p++) {
      const doc = await cargarDoc(`index.php?a=garage&ptrailers=${p}`);
      const nuevos = [...doc.querySelectorAll('[onclick*="garage_trailer"]')].map((a) => {
        const t = (a.getAttribute('onclick').match(/t=(\d+)/) || [])[1];
        let card = a;
        for (let i = 0; i < 8 && card.parentElement && !card.querySelector('img[src*="trailers/"]'); i++) card = card.parentElement;
        const txt = card.textContent.replace(/\s+/g, ' ');
        const n = ((card.querySelector('img[src*="trailers/"]')?.getAttribute('src') || '').match(/trailers\/(\d+)/) || [])[1];
        return { t, tipo: tipos[n] || `tipo ${n}`, loc: (txt.match(/% (.+?) €/) || [])[1]?.trim() || '', acc: (txt.match(/Acción: (\S+)/) || [])[1] || (/En camino/.test(txt) ? 'Conduciendo' : '?') };
      }).filter((x) => x.t && !lista.some((y) => y.t === x.t));
      if (!nuevos.length) break;
      lista.push(...nuevos);
    }
    store.set('remolques.cache', { t: Date.now(), lista });
    return lista;
  }
  // Remolques libres de un tipo por ciudad (aparcados y sin acción)
  async function remolquesLibres(tipo) {
    const o = {};
    (await remolquesFlota()).filter((r) => r.tipo === tipo && r.loc && r.loc !== 'En camino' && r.acc === 'Nada').forEach((r) => { o[r.loc] = (o[r.loc] || 0) + 1; });
    return o;
  }
  // De qué ciudad sacar los camiones para llevarlos a «destino»: las más cercanas con camiones libres;
  // de las 3 mejores se calcula la ruta y se queda la de menos tramos (a igualdad, menos km)
  // Camiones libres por ciudad para salir de ruta: aparcados (no los que vienen de camino), menos las cargas ya
  // aceptadas allí, y como mucho los remolques libres del tipo
  async function libresParaRuta(tipo, forzar = false) {
    const b = balancePorCiudad(await datosFlota(forzar));
    const rem = {};
    (await remolquesFlota(forzar)).filter((r) => r.tipo === tipo && r.loc && r.loc !== 'En camino' && r.acc === 'Nada').forEach((r) => { rem[r.loc] = (rem[r.loc] || 0) + 1; });
    return Object.fromEntries(Object.entries(b).map(([x, v]) => [x, Math.min(v.aqui - v.aceptadas, rem[x] || 0)]).filter(([, n]) => n > 0));
  }
  async function mejorOrigen(destino, tipo, necesarios, aviso, { forzar = false, excluir = [] } = {}) {
    // Hace falta camión Y remolque del tipo: en cada ciudad cuenta el menor de los dos
    aviso(`buscando camiones y remolques ${tipo}…`);
    const porCiudad = await libresParaRuta(tipo, forzar);
    const libres = Object.entries(porCiudad).filter(([x]) => !excluir.some((y) => normCiudad(y) === normCiudad(x)));
    if (!libres.length) return { error: `No tienes ${excluir.length ? 'más ' : ''}camiones con remolque ${tipo} libres${excluir.length ? ` fuera de ${excluir.join(', ')}` : ''}` };
    aviso(`midiendo distancias desde ${destino}…`);
    const dist = await distanciasDesde(destino);
    const km = (x) => (normCiudad(x) === normCiudad(destino) ? 0 : dist[normCiudad(x)] ?? 5000);
    const orden = libres.sort((p, q) => ((p[1] >= necesarios ? 0 : 1) - (q[1] >= necesarios ? 0 : 1)) || km(p[0]) - km(q[0])).slice(0, 3);
    let mejor = null;
    for (const [x, n] of orden) {
      const r = await rutaA(destino, { nombre: x }, tipo, (t) => aviso(`desde ${x}: ${t}`));
      if (r.error) continue;
      const total = r.tramos.reduce((a, t) => a + t.km, 0);
      if (!mejor || r.tramos.length < mejor.r.tramos.length || (r.tramos.length === mejor.r.tramos.length && total < mejor.total)) mejor = { origen: x, libres: n, r, total };
      if (r.tramos.length <= 1) break; // directo: no hay nada mejor
    }
    return mejor || { error: `No encuentro ruta a ${destino} desde ${orden.map((o) => o[0]).join(', ')}` };
  }
  // En Viajes: ruta a casa o a cualquier ciudad (p. ej. el origen de un proyecto), con cuántos camiones mandar.
  // El plan se guarda; cada vez que entras en Viajes se marca el tramo que toca (Enter acepta) hasta completar
  // los camiones pedidos en ese tramo.
  const tramoClave = (t) => `${normCiudad(t.salida)}>${normCiudad(t.destino)}`;
  // Cuántos viajes hay que aceptar en cada tramo: con varias ciudades de salida, cada grupo suma en sus tramos
  const objetivoTramo = (p, t) => p.objetivo?.[tramoClave(t)] ?? p.camiones;
  const tramoPendiente = (p, t) => !p.camiones || (p.aceptados?.[tramoClave(t)] || 0) < objetivoTramo(p, t);
  const filaDeTramo = (todas, p) => {
    const pendientes = p.tramos.filter((t) => tramoPendiente(p, t));
    return todas.find((y) => (!p.tipo || y.f.tipo === p.tipo) && pendientes.some((t) => tramoClave(t) === tramoClave({ salida: y.f.salida, destino: y.f.destino })));
  };
  function panelVolverCasa(todas) {
    let caja = document.getElementById('lth-casa');
    if (!caja) { caja = nota(''); caja.id = 'lth-casa'; }
    // Ciudad donde están tus camiones: la que más viajes tiene en esta lista
    const cuenta = {};
    todas.forEach((x) => { cuenta[x.f.salida] = (cuenta[x.f.salida] || 0) + 1; });
    const origen = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]?.[0];
    const tipoFlota = (() => { const c = {}; todas.forEach((x) => { c[x.f.tipo] = (c[x.f.tipo] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; })();
    let plan = store.get('planCasa', null);
    // Ruta a casa cumplida: la flota ya está allí
    if (plan && !plan.destino && origen && normCiudad(origen) === normCiudad(CFG.ciudadSede)) { store.set('planCasa', null); plan = null; }
    const destino = plan?.destino || CFG.ciudadSede;
    const pintarPlan = () => {
      const p = store.get('planCasa', null);
      if (!p) return '';
      const fil = filaDeTramo(todas, p);
      const min = (t) => (CFG.minutosFijos * CFG.factorAcciones + t.km * CFG.minutosPorKm * CFG.factorConduccion);
      const hecho = (t) => p.camiones ? ` · <b>${p.aceptados?.[tramoClave(t)] || 0}/${objetivoTramo(p, t)}</b>` : '';
      return `<br>${p.tramos.map((t, i) => `${i + 1}) <b>${t.salida} → ${t.destino}</b> · ${fmt(t.km)} km · ${fmt(netoViaje(t.pago, t.km))} € · ~${Math.ceil(min(t))} min${hecho(t)}`).join('<br>')}` +
        (p.tipo && p.tipo !== tipoFlota ? `<br><span class="lth-mal">Viajes de tipo ${p.tipo}: necesitas remolques ${p.tipo} libres donde empieza la ruta (${p.origen})</span>` : '') +
        `<br><span class="lth-dim">${(p.origenes || []).length > 1 ? '' : `Total ${fmt(p.tramos.reduce((a, t) => a + netoViaje(t.pago, t.km), 0))} € por camión`}${p.camiones ? ` · ${p.camiones} camión(es)` : ''}</span>` +
        (p.faltan > 0 ? `<br><span class="lth-mal">Pediste ${p.pedidos}: en ${p.origenes.join(', ')} solo había ${p.camiones} con remolque libre. Faltan ${p.faltan}</span>` : '') +
        (fil ? '<br><span class="lth-ok">Tramo disponible aquí: marcado (Enter acepta)</span>' : '');
    };
    // Título: con una ruta guardada, su destino; sin ruta, el panel es para llevar camiones a una ciudad
    caja.innerHTML = (plan ? `📍 <b>Ruta a ${plan.destino || CFG.ciudadSede}</b>` : '📍 <b>Llevar camiones a una ciudad</b>') +
      (plan?.motivo ? ` <span class="lth-dim">(${plan.motivo})</span>` : '') + pintarPlan();
    const boton2 = (txt, color, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `display:block;margin-top:4px;background:${color};color:#fff;border:0;border-radius:5px;padding:4px 8px;cursor:pointer`;
      b.onclick = () => fn(b);
      caja.appendChild(b);
      return b;
    };
    // opciones.sumar: añadir un grupo más (los que faltan, desde otra ciudad) al plan que ya hay
    const calcular = async (b, dest, opciones = {}) => {
      let desde = opciones.origen || origen || CFG.ciudadSede;
      const tipo = opciones.tipo || tipoFlota;
      b.disabled = true;
      const aviso = (t) => { b.textContent = `${opciones.destino ? '📍' : '🏠'} ${t}`; };
      const previo = opciones.sumar ? store.get('planCasa', null) : null;
      const yaUsados = previo?.origenes || [];
      let r, libres = Infinity;
      if (opciones.auto) {
        // Elegir la ciudad de salida: la más cercana con camiones libres y la ruta con menos tramos
        const m = await mejorOrigen(dest, tipo, opciones.camiones || 1, aviso, { forzar: true, excluir: yaUsados });
        if (m.error) r = m; else { desde = m.origen; r = m.r; libres = m.libres; }
      } else {
        r = await rutaA(dest, { nombre: desde }, tipo, aviso);
        if (opciones.camiones) libres = (await libresParaRuta(tipo, true))[desde] || 0;
      }
      if (!r.error && opciones.camiones && libres <= 0) r = { error: `En ${desde} no hay camiones con remolque ${tipo} libres` };
      if (r.error) { caja.innerHTML += `<br><span class="lth-mal">${r.error}</span>`; b.disabled = false; return; }
      // Nunca más viajes que camiones libres en la salida: el resto queda como «faltan» para otra ciudad
      const pedidos = opciones.camiones || 0;
      const n = pedidos ? Math.min(pedidos, libres) : 0;
      const motivo = `${opciones.motivo ? `${opciones.motivo} · ` : ''}desde ${desde}${pedidos ? ` (${n})` : ''}`;
      let plan;
      if (previo) {
        plan = { ...previo, objetivo: { ...(previo.objetivo || Object.fromEntries(previo.tramos.map((t) => [tramoClave(t), previo.camiones]))) } };
        r.tramos.forEach((t) => {
          const k = tramoClave(t);
          if (!plan.tramos.some((y) => tramoClave(y) === k)) plan.tramos.push(t);
          plan.objetivo[k] = (plan.objetivo[k] || 0) + n;
        });
        plan.camiones += n;
        plan.faltan = Math.max(0, previo.faltan - n);
        plan.origenes = [...yaUsados, desde];
        plan.motivo = `${previo.motivo} · +${n} desde ${desde}`;
      } else {
        plan = { t: Date.now(), tramos: r.tramos, destino: opciones.destino || null, camiones: n, pedidos, faltan: pedidos - n, origenes: [desde], tipo: opciones.tipo || null, origen: desde, motivo, aceptados: {} };
      }
      store.set('planCasa', plan);
      panelVolverCasa(todas);
      marcarTramoCasa(todas);
    };
    // (Para traer TODA la flota a la sede está «🏠 Vuelta a casa»; para unos pocos, este formulario con la sede)
    // Formulario: ciudad, cuántos camiones, tipo de remolque (con cuántos libres y dónde) y salida
    boton2('📍 Llevar camiones a una ciudad…', '#0ea5e9', async (b) => {
      b.textContent = '📍 Leyendo remolques…';
      const rems = await remolquesFlota();
      const porTipo = {};
      rems.filter((r) => r.loc && r.loc !== 'En camino' && r.acc === 'Nada').forEach((r) => {
        porTipo[r.tipo] = porTipo[r.tipo] || {};
        porTipo[r.tipo][r.loc] = (porTipo[r.tipo][r.loc] || 0) + 1;
      });
      const tipos = Object.keys(porTipo).sort((x, y) => Object.values(porTipo[y]).reduce((a, n) => a + n, 0) - Object.values(porTipo[x]).reduce((a, n) => a + n, 0));
      const opcionTipo = (t) => { const tot = Object.values(porTipo[t]).reduce((a, n) => a + n, 0); const sitios = Object.entries(porTipo[t]).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([c, n]) => `${c} ${n}`).join(', '); return `<option value="${t}">${t} — ${tot} libre(s): ${sitios}</option>`; };
      const form = document.createElement('div');
      form.style.cssText = 'margin-top:6px;display:grid;gap:4px';
      const inp = 'background:#1f2937;color:#fff;border:1px solid #4b5563;border-radius:4px;padding:3px';
      form.innerHTML = `<label>Ciudad destino <input id="lth-r-dest" style="${inp};width:100%" value="${plan?.destino || CFG.ciudadSede || ''}" placeholder="p. ej. ${CFG.ciudadSede || 'Cork'}"></label>` +
        `<label>Camiones <input id="lth-r-n" type="number" min="0" style="${inp};width:60px" value="${plan?.camiones || 1}"></label>` +
        `<label>Remolque <select id="lth-r-tipo" style="${inp};width:100%">${tipos.map(opcionTipo).join('')}</select></label>` +
        '<label>Salida <select id="lth-r-desde" style="' + inp + ';width:100%"></select></label>' +
        '<button id="lth-r-ok" style="background:#22c55e;color:#fff;border:0;border-radius:5px;padding:4px 8px;cursor:pointer">Calcular ruta</button>';
      b.replaceWith(form);
      const selTipo = form.querySelector('#lth-r-tipo');
      const selDesde = form.querySelector('#lth-r-desde');
      const pintarDesde = () => {
        const t = selTipo.value;
        selDesde.innerHTML = '<option value="">Automático (la más cercana con remolques de ese tipo)</option>' +
          Object.entries(porTipo[t] || {}).sort((p, q) => q[1] - p[1]).map(([c, n]) => `<option value="${c}">${c} (${n} remolque(s))</option>`).join('');
      };
      selTipo.onchange = pintarDesde;
      pintarDesde();
      form.querySelector('#lth-r-ok').onclick = (e) => {
        const dest = form.querySelector('#lth-r-dest').value.trim();
        if (!dest) return;
        const desde = selDesde.value;
        const ok = e.target;
        calcular(ok, dest, { destino: dest, camiones: parseInt(form.querySelector('#lth-r-n').value, 10) || 0, tipo: selTipo.value, origen: desde || null, auto: !desde });
      };
    });
    if (plan?.faltan > 0 && plan.destino) {
      boton2(`📍 Los ${plan.faltan} que faltan: desde la siguiente ciudad más cercana`, '#0ea5e9', (b) =>
        calcular(b, plan.destino, { destino: plan.destino, camiones: plan.faltan, tipo: plan.tipo, auto: true, sumar: true }));
    }
    if (plan) boton2('Olvidar la ruta', '#6b7280', () => { store.set('planCasa', null); panelVolverCasa(todas); });
    // Pedido desde la página de un proyecto: calcularlo al entrar
    const pend = store.get('planPendiente', null);
    if (pend && Date.now() - pend.t < 10 * 60 * 1000) {
      store.set('planPendiente', null);
      const b = boton2(`📍 Calculando ruta a ${pend.destino}…`, '#0ea5e9', () => {});
      calcular(b, pend.destino, { destino: pend.destino, camiones: pend.camiones, tipo: pend.tipo, origen: pend.origen, auto: !pend.origen, motivo: pend.motivo });
    }
  }
  function marcarTramoCasa(todas) {
    const p = store.get('planCasa', null);
    if (!p) return;
    const x = filaDeTramo(todas, p);
    if (!x) return;
    x.r.style.outline = '3px solid #0ea5e9';
    x.radio.checked = true;
    elegir(x.lista, x.radio);
    store.set('tramoMarcado', tramoClave({ salida: x.f.salida, destino: x.f.destino }));
  }
  // Al aceptar el tramo marcado se cuenta; con el número de camiones pedido completo, se pasa al siguiente
  function contarTramoAceptado(respuesta) {
    const p = store.get('planCasa', null);
    const k = store.get('tramoMarcado', null);
    if (!p || !k || !p.camiones || !/FREIGHT_ACCEPTED/.test(respuesta || '')) return;
    const [salida, destino] = (store.get('viajeElegido', null)?.firma || '').split('|');
    if (!salida || tramoClave({ salida, destino }) !== k) return;
    p.aceptados = { ...(p.aceptados || {}), [k]: (p.aceptados?.[k] || 0) + 1 };
    store.set('planCasa', p);
    if (p.aceptados[k] >= (p.objetivo?.[k] ?? p.camiones)) {
      // Tramo completo: se desmarca para no aceptar de más
      store.set('viajeElegido', null);
      store.set('tramoMarcado', null);
      setTimeout(() => listas.forEach((l) => l.filas.forEach((y) => { y.radio.checked = false; y.r.classList.remove('clicked'); y.r.style.outline = ''; })), 120);
    }
    const caja = document.getElementById('lth-casa');
    if (caja) caja.querySelector('.lth-ok')?.insertAdjacentHTML('afterend', ` <b>${p.aceptados[k]}/${p.objetivo?.[k] ?? p.camiones}</b>`);
  }

  // Lista de proyectos (Aceptado / Disponible / otras): destaca los de tu tipo de remolque y dice si tienes
  // camiones en su ciudad de origen (o llegando); el resto se atenúa
  async function mejorarProyectosLista() {
    const tarjetas = [...document.querySelectorAll('#page-content .kt-widget__item')].filter((e) => /Cargas:/.test(e.textContent) && /Tipo:/.test(e.textContent)).map((item) => {
      let raiz = item;
      // La tarjeta entera (cabecera con la ciudad + cuerpo + botón «Información»)
      while (raiz.parentElement && !(/Trate de entregar/.test(raiz.textContent) && /Informaci/.test(raiz.textContent))) raiz = raiz.parentElement;
      const t = raiz.textContent.replace(/\s+/g, ' ').trim();
      const ciudad = (t.match(/^(.+?)\s*(?:<\s*\d+\s*Horas)?\s*Trate de entregar/) || [])[1]?.replace(/^(Disponible|Aceptado)\s+/, '').trim();
      const tipo = (t.match(/Tipo: (\S+)/) || [])[1];
      const cargas = num((t.match(/Cargas: (\d+)/) || [])[1]);
      const enlace = raiz.querySelector('a[href*="concernprojects_open"], [onclick*="concernprojects_open"]');
      return { raiz, ciudad, tipo, cargas, enlace };
    }).filter((x) => x.ciudad && x.tipo);
    if (!tarjetas.length) return;
    let b = {};
    try { b = balancePorCiudad(await datosFlota()); } catch (e) { /* sin balance */ }
    const mios = tarjetas.filter((x) => x.tipo === CFG.remolque);
    tarjetas.forEach((x) => {
      if (x.tipo !== CFG.remolque) { x.raiz.style.opacity = '0.45'; return; }
      x.raiz.style.outline = '3px solid #22c55e';
      const v = b[x.ciudad];
      const hay = v ? v.aqui + v.llegan - v.aceptadas : 0;
      const div = document.createElement('div');
      div.style.cssText = 'margin-top:6px;font-weight:600';
      div.innerHTML = hay > 0 ? `✅ Tienes ${hay} camión(es) libres o llegando a ${x.ciudad} (hacen falta ${x.cargas})`
        : `📍 No tienes camiones en ${x.ciudad} `;
      // Ciudad tuya más cercana (una lectura por proyecto, solo para los de tu tipo)
      if (hay < (x.cargas || 1) && mios.indexOf(x) < 3) {
        const cerca = document.createElement('span');
        cerca.className = 'lth-dim';
        cerca.textContent = ' · buscando tu ciudad más cercana…';
        div.appendChild(cerca);
        distanciasDesde(x.ciudad).then((dist) => {
          const libres = Object.entries(b).map(([c, v]) => [c, v.aqui + v.llegan - v.aceptadas, dist[normCiudad(c)]]).filter(([, n, km]) => n > 0 && isFinite(km)).sort((p, q) => p[2] - q[2]);
          cerca.textContent = libres.length ? ` · más cerca: ${libres[0][0]} (${fmt(libres[0][2])} km, ${libres[0][1]} libres)` : ' · ninguna ciudad tuya a un viaje directo';
        }).catch(() => { cerca.textContent = ''; });
      }
      if (!(hay >= x.cargas)) {
        const bt = document.createElement('button');
        bt.textContent = `Llevar ${Math.max(1, (x.cargas || 0) - Math.max(0, hay))} a ${x.ciudad}`;
        bt.style.cssText = 'margin-left:6px;background:#0ea5e9;color:#fff;border:0;border-radius:4px;padding:2px 8px;cursor:pointer';
        bt.onclick = (e) => {
          e.preventDefault(); e.stopPropagation();
          store.set('planPendiente', { t: Date.now(), destino: x.ciudad, camiones: Math.max(1, (x.cargas || 0) - Math.max(0, hay)), tipo: x.tipo, motivo: `proyecto de ${x.ciudad}` });
          location.href = 'index.php?a=trips';
        };
        div.appendChild(bt);
      }
      x.raiz.appendChild(div);
    });
    nota(`📦 Proyectos de tipo <b>${CFG.remolque}</b> (los tuyos): <b>${mios.length}</b> de ${tarjetas.length}` +
      (mios.length ? `<br>${mios.map((x) => `${x.ciudad} · ${x.cargas} cargas`).join('<br>')}` : '') +
      '<br><span class="lth-dim">Los de otros tipos salen atenuados: necesitarías otros remolques</span>');
  }
  // Página de un proyecto de la corporación: «Llevar N camiones a <origen>» calcula la ruta en Viajes
  function mejorarProyecto() {
    const t = (document.querySelector('#page-content')?.textContent || '').replace(/\s+/g, ' ');
    const filas = [...document.querySelectorAll('#page-content table tr')].map((r) => [...r.cells].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
    const conSalida = filas.find((c) => c.length > 4 && /km/.test(c.join(' ')) && c[3]);
    const origen = conSalida?.[3];
    const tipo = conSalida?.[conSalida.length - 1] || 'Defecto';
    const cargas = num((t.match(/Cargas (\d+)/) || [])[1]);
    const dueno = (t.match(/Aceptado: (\S+)/) || [])[1];
    if (!origen) return;
    const caja = nota(`📦 Proyecto desde <b>${origen}</b> · ${cargas || '?'} cargas de tipo <b>${tipo}</b>${dueno ? ` · aceptado por ${dueno}` : ''}<br><span class="lth-dim">Buscando remolques ${tipo}…</span>`);
    remolquesLibres(tipo).then((rem) => {
      const tot = Object.values(rem).reduce((a, n) => a + n, 0);
      caja.innerHTML = caja.innerHTML.replace(/<br><span class="lth-dim">Buscando[^<]*<\/span>/, '') +
        (tot ? `<br>Remolques ${tipo} libres: <b>${tot}</b> (${Object.entries(rem).map(([c, n]) => `${c} ${n}`).join(', ')})` : `<br><span class="lth-mal">No tienes remolques ${tipo} libres: cómpralos (se entregan en la sede)</span>`);
    }).catch(() => {});
    boton(`📍 Llevar ${cargas || ''} camión(es) a ${origen}`, () => {
      store.set('planPendiente', { t: Date.now(), destino: origen, camiones: cargas || 0, tipo, motivo: `proyecto de ${origen}` });
      location.href = 'index.php?a=trips';
    });
  }

  function bloquesViajes() {
    const todas = listas.flatMap((l) => l.filas.map((x) => ({ ...x, lista: l }))).filter((x) => x.f && x.f.salida && x.f.destino && isFinite(x.f.neto));
    if (!todas.length) return;
    if (pagina === 'trips' && CFG.ciudadSede) {
      panelVolverCasa(todas);
      const plan = store.get('planCasa', null);
      // Con plan, el tramo que toca manda; si aquí no hay tramo pendiente, sigue la selección normal
      if (plan && filaDeTramo(todas, plan)) { marcarTramoCasa(todas); return; }
      store.set('tramoMarcado', null);
    }
    const b = balanceVivo ? balanceVivo() : null;
    const mejores = todas.map((x) => ({ ...x, cupo: b ? Math.max(0, cupoViaje(b, x.f)) : 0 }))
      .filter((x) => !b || x.cupo > 0)
      .sort((p, q) => q.f.porMin - p.f.porMin).slice(0, 3);
    const caja = document.getElementById('lth-bloques') || Object.assign(nota(''), { id: 'lth-bloques' });
    if (!mejores.length) { caja.innerHTML = '<span class="lth-dim">🧭 No queda cupo en las ciudades de estos viajes</span>'; return; }
    caja.innerHTML = '🧭 <b>Mejores bloques</b> <span class="lth-dim">(clic: marcar ese viaje)</span>';
    mejores.forEach((x) => {
      const d = document.createElement('div');
      d.style.cssText = 'cursor:pointer;padding:2px 0';
      d.innerHTML = `<b>${x.f.salida} → ${x.f.destino}</b>: ${fmt(x.f.neto)} € · ${fmt(x.f.km)} km · ${fmt(x.f.porMin)} €/min` +
        (x.cupo ? `<br><span class="lth-dim">× ${x.cupo} camiones = <span class="lth-ok">${fmt(x.f.neto * x.cupo)} €</span></span>` : '');
      d.onclick = () => { x.radio.checked = true; elegir(x.lista, x.radio); x.r.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      caja.appendChild(d);
    });
  }
  // Al llenarse la ciudad del viaje marcado, marcar el mejor viaje (€/min) de la ciudad con más hueco:
  // así se reparten los camiones por todas las ciudades solo con Espacio
  function autoElegirViaje() {
    if (!CFG.elegirViajeSolo || !balanceVivo || store.get('tramoMarcado', null)) return;
    const b = balanceVivo();
    const todas = listas.flatMap((l) => l.filas.map((y) => ({ ...y, lista: l }))).filter((y) => y.f && isFinite(y.f.porMin));
    // El marcado sigue mientras su viaje (camión + remolque de su tipo) tenga hueco
    const firmaActual = store.get('viajeElegido', null)?.firma || '';
    const salidaActual = firmaActual.split('|')[0];
    const actualF = todas.find((y) => firma(y.f) === firmaActual)?.f;
    if (actualF && cupoViaje(b, actualF) > 0) return;
    const ciudades = Object.keys(b).filter((x) => cupoCiudad(b, x) > 0).sort((x, y) => cupoCiudad(b, y) - cupoCiudad(b, x));
    for (const x of ciudades) {
      // Solo viajes con remolque libre de su tipo en esa ciudad
      const posibles = todas.filter((y) => y.f.salida === x && cupoViaje(b, y.f) > 0);
      let mejor;
      if (modoCasa()) {
        // Vuelta a casa: los de la sede se quedan; en las demás, el viaje que más acerca (cuando ya hay distancias)
        if (normCiudad(x) === normCiudad(CFG.ciudadSede) || !distCasaVivo) continue;
        mejor = viajeHaciaCasa(posibles.map((y) => ({ ...y.f, _y: y })), x, distCasaVivo)?.v._y;
      } else mejor = posibles.sort((p, q) => q.f.porMin - p.f.porMin)[0];
      if (!mejor) continue;
      listas.forEach((l) => l.filas.forEach((y) => y.r.classList.remove('clicked')));
      mejor.radio.checked = true;
      mejor.r.classList.add('clicked');
      elegir(mejor.lista, mejor.radio);
      mejor.r.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const caja = document.getElementById('lth-auto-viaje') || Object.assign(nota(''), { id: 'lth-auto-viaje' });
      caja.innerHTML = `➡ <b>${x}</b>: hueco para ${cupoViaje(b, mejor.f)} · marcado ${mejor.f.salida} → ${mejor.f.destino} (${mejor.f.tipo})` +
        `${salidaActual && salidaActual !== x ? ` <span class="lth-dim">(${salidaActual} ya está completa)</span>` : ''}<br><b>Espacio</b>: aceptar`;
      return;
    }
  }
  async function balanceViajes() {
    const caja = nota('Camiones por ciudad: leyendo…');
    let datos, extra = {}, rems = null, extraTipo = {};
    const calcularRemolques = () => {
      if (!rems) return {};
      const o = {};
      const suma = (x, t, n) => { if (!x || !t) return; o[x] = o[x] || {}; o[x][t] = (o[x][t] || 0) + n; };
      rems.filter((r) => r.loc && r.loc !== 'En camino').forEach((r) => suma(r.loc, r.tipo, 1));
      datos.cargas.forEach((c) => {
        if (['Cargando', 'Cargado'].includes(c.estado)) suma(c.origen, c.tipo, -1);
        else if (c.estado === 'Aceptado') suma(c.origen, c.tipo, -1);
        else if (c.estado === 'Conduciendo') suma(c.destino, c.tipo, 1);
      });
      Object.entries(extraTipo).forEach(([k, n]) => { const [x, t] = k.split('|'); suma(x, t, -n); });
      return o;
    };
    const pintar = () => {
      const min = Math.round((Date.now() - datos.leido) / 60000);
      caja.innerHTML = `Camiones por ciudad <span class="lth-dim">(${datos.camiones.length} camiones · garaje leído ${min ? `hace ${min} min` : 'ahora'})</span><br>` +
        htmlBalance(balancePorCiudad(datos, extra));
      balanceVivo = () => balancePorCiudad(datos, extra);
      remolquesVivo = rems ? calcularRemolques : null;
      atenuarViajes();
      bloquesViajes();
      // Tras aceptar, el juego desmarca y se restaura la selección (50 ms): se elige después
      setTimeout(autoElegirViaje, 150);
    };
    // Releer todo: garaje, empleados y almacén (tras comprar camiones, contratar o mover gente)
    boton('↻ Recalcular camiones por ciudad', async (b) => {
      b.textContent = 'Leyendo…';
      try { datos = await datosFlota(true); rems = await remolquesFlota(true); extra = {}; extraTipo = {}; pintar(); } finally { b.textContent = '↻ Recalcular camiones por ciudad'; }
    }).classList.add('lth-sec');
    try {
      datos = await datosFlota();
      pintar();
      // Remolques por tipo: hasta tenerlos, solo cuentan los camiones
      remolquesFlota().then((r) => { rems = r; pintar(); }).catch((e) => console.error('[LTH]', e));
      // Los km de los viajes de esta página alimentan el mapa de distancias (vuelta a casa)
      aprenderKm(listas.flatMap((l) => l.filas.map((x) => x.f)).filter((f) => f?.salida && f.destino && f.km));
      // Vuelta a casa: aviso, botón y distancias a la sede
      const cajaCasaV = nota('');
      const pintarCasaV = () => {
        cajaCasaV.innerHTML = modoCasa()
          ? `🏠 <b>Vuelta a casa activa</b> → ${CFG.ciudadSede}` +
            ' <button style="margin-left:4px;background:#6b7280;color:#fff;border:0;border-radius:4px;padding:1px 6px;cursor:pointer">Quitar</button>' +
            `<br><b>1.</b> Aquí: <b>Espacio</b> acepta el viaje marcado (el que más acerca a ${CFG.ciudadSede}); al llenarse una ciudad, salta a la siguiente` +
            '<br><b>2.</b> En el Almacén: <b>Espacio</b> como siempre (asignar, cargar, conducir, descargar, terminar). Cada camión que queda libre coge allí mismo su siguiente viaje hacia casa' +
            `<br><span class="lth-dim">Los que llegan a ${CFG.ciudadSede} se quedan quietos para venderlos</span>` +
            (store.get('planCasa', null) ? '<br><span class="lth-mal">Tienes una ruta guardada: se marca antes. «Olvidar la ruta» para que mande solo la vuelta a casa</span>' : '')
          : `<button style="background:#0ea5e9;color:#fff;border:0;border-radius:4px;padding:2px 8px;cursor:pointer">🏠 Vuelta a casa: todos a ${CFG.ciudadSede}</button>` +
            `<br><span class="lth-dim">Para unos pocos: «📍 Llevar camiones a una ciudad…» con ${CFG.ciudadSede}</span>`;
        cajaCasaV.querySelector('button').onclick = () => {
          store.set('modoCasa', !modoCasa());
          store.set('viajeElegido', null);
          pintarCasaV();
          if (modoCasa()) distanciasACasa().then((D) => { distCasaVivo = D; pintar(); }).catch(() => {}); else pintar();
        };
      };
      pintarCasaV();
      if (modoCasa()) distanciasACasa().then((D) => { distCasaVivo = D; pintar(); }).catch((e) => console.error('[LTH]', e));
      if (W.jQuery) W.jQuery(W.document).on('ajaxComplete', (ev, xhr, ajustes) => {
        if (!/trip_accept/.test(ajustes?.url || '')) return;
        contarTramoAceptado(xhr?.responseText);
        const [salida, , tipo] = (store.get('viajeElegido', null)?.firma || '').split('|');
        if (salida) {
          extra[salida] = (extra[salida] || 0) + 1;
          if (tipo) extraTipo[`${salida}|${tipo}`] = (extraTipo[`${salida}|${tipo}`] || 0) + 1;
          pintar();
        }
      });
    } catch (e) { caja.textContent = 'No pude leer la flota (mira la consola)'; console.error('[LTH]', e); }
  }
  // En Empleados: enfermos en rojo, parados en ciudades sin camiones en naranja, y resumen de toda la plantilla
  async function mejorarEmpleados() {
    const sinCamiones = (loc, datos) => !datos.camiones.some((c) => c.loc === loc) &&
      !datos.cargas.some((c) => EN_CAMINO.includes(c.estado) && c.destino === loc);
    const caja = nota('Plantilla: leyendo…');
    try {
      const datos = await datosFlota();
      // Colorea las filas visibles; se repite cuando el juego cambia de página (lo hace sin recargar)
      const colorear = () => leerPersonal(document).forEach((e) => {
        const fondo = e.acc === 'Enfermo' ? 'rgb(254, 226, 226)'
          : e.acc === 'Nada' && sinCamiones(e.loc, datos) ? 'rgb(255, 237, 213)' : '';
        if (e.fila.style.backgroundColor !== fondo) e.fila.style.backgroundColor = fondo;
        if (fondo === 'rgb(255, 237, 213)' && !e.fila.title) e.fila.title = `Parado en ${e.loc}: no hay camiones ahí`;
      });
      colorear();
      let pendiente = null;
      new MutationObserver(() => { clearTimeout(pendiente); pendiente = setTimeout(colorear, 50); })
        .observe(document.body, { childList: true, subtree: true });
      const resumen = (rol, nombre) => {
        const g = datos.personal.filter((e) => e.rol === rol);
        const enf = g.filter((e) => e.acc === 'Enfermo');
        const parados = g.filter((e) => e.acc === 'Nada' && sinCamiones(e.loc, datos));
        const cuenta = (l) => Object.entries(l.reduce((a, e) => ((a[e.loc] = (a[e.loc] || 0) + 1), a), {})).map(([k, v]) => `${k} ×${v}`).join(', ');
        return `<b>${nombre}</b>: ${g.length}` +
          (enf.length ? `<br><span class="lth-mal">enfermos ${enf.length}</span> <span class="lth-dim">${cuenta(enf)}</span>` : '') +
          (parados.length ? `<br><span style="color:#fb923c;font-weight:600">parados sin camiones ${parados.length}</span> <span class="lth-dim">${cuenta(parados)}</span>` : '');
      };
      caja.innerHTML = resumen('Camionero', 'Camioneros') + '<br>' + resumen('Empleado', 'Mozos de almacén') +
        '<br><span class="lth-dim">Rojo: enfermo · naranja: parado donde no hay camiones (para moverlo). Esta página: colores; el resumen cuenta todas las páginas.</span>';
      // Traslados por puesto: solo se propone mover a alguien si en otra ciudad con camiones FALTA alguien de su
      // puesto (por enfermos, o porque hay más camiones que camioneros). Un parado que no hace falta se queda.
      const b = balancePorCiudad(datos);
      const conCamiones = Object.entries(b).filter(([, v]) => v.aqui + v.llegan > 0);
      const del = (rol, x, f) => datos.personal.filter((e) => e.rol === rol && e.loc === x && f(e)).length;
      const PUESTOS = [
        { rol: 'Camionero', nombre: 'camionero', faltan: (x, v) => {
          const enf = del('Camionero', x, (e) => e.acc === 'Enfermo');
          const sanos = del('Camionero', x, (e) => e.acc !== 'Enfermo') + v.llegan;
          const n = Math.max(enf, v.aqui + v.llegan - sanos);
          return [n, enf ? `${enf} enfermo(s)` : 'más camiones que camioneros'];
        } },
        // El mozo viaja con la carga, como el camionero: en una ciudad a la que solo llegan camiones no falta nadie
        { rol: 'Empleado', nombre: 'mozo', faltan: (x, v) => {
          const enf = del('Empleado', x, (e) => e.acc === 'Enfermo');
          const sanos = del('Empleado', x, (e) => e.acc !== 'Enfermo') + v.llegan;
          const n = Math.max(enf, v.aqui + v.llegan - sanos);
          return [n, enf ? `${enf} enfermo(s)` : 'más camiones que mozos'];
        } },
      ];
      const lineas = [];
      PUESTOS.forEach((p) => {
        const libres = datos.personal.filter((e) => e.rol === p.rol && e.acc === 'Nada' && e.e && sinCamiones(e.loc, datos));
        const faltas = conCamiones.map(([x, v]) => [x, ...p.faltan(x, v)]).filter(([, n]) => n > 0).sort((a, c) => c[1] - a[1]);
        const items = [];
        const pendientes = [];
        faltas.forEach(([x, n, porque]) => {
          const cuantos = Math.min(n, libres.length);
          libres.splice(0, cuantos).forEach((e) => items.push({ e: e.e, destino: x, desde: e.loc }));
          if (cuantos) lineas.push(`🚕 ${cuantos} ${p.nombre}(s) → <b>${x}</b> <span class="lth-dim">(${porque})</span>`);
          if (n > cuantos) pendientes.push(`${n - cuantos} en ${x} (${porque})`);
        });
        if (pendientes.length) lineas.push(`<span class="lth-mal">Faltan ${p.nombre}s</span>: ${pendientes.join(', ')} <span class="lth-dim">· no hay parados para mover: contrata o espera</span>`);
        if (libres.length && !faltas.length) lineas.push(`<span class="lth-dim">${libres.length} ${p.nombre}(s) parado(s) sin camiones, pero no hacen falta en otro sitio</span>`);
        if (items.length) {
          boton(`🚕 Mover ${items.length} ${p.nombre}(s): ${[...new Set(items.map((i) => i.destino))].join(', ')}`, () => {
            store.set('trasladoCola', { items });
            location.href = `index.php?a=employees_transfer&e=${items[0].e}`;
          });
        }
      });
      if (lineas.length) nota(lineas.join('<br>'));
      panelEdades(datos);
    } catch (e) { caja.textContent = 'No pude leer la plantilla (mira la consola)'; console.error('[LTH]', e); }
  }

  // ##################### 4. ALMACÉN: la vuelta desde la lista #####################

  // ===== 4.1 Almacén: qué cargas esperan un clic tuyo =====
  function leerCargas(doc) {
    return [...doc.querySelectorAll('tr[onclick*="a=freight&n="]')].map((r) => {
      const n = (r.getAttribute('onclick').match(/n=(\d+)/) || [])[1];
      const txt = r.textContent.replace(/\s+/g, ' ');
      const estado = (txt.match(/#\d+ (\S+)/) || [])[1] || '';
      const numero = (txt.match(/#(\d+)/) || [])[1] || '';
      // Celda 0: «Origen -> #N Estado» · celda 1: «Destino 1.379 km Tipo» o «Destino 00:18:53 Tipo»
      const c0 = r.cells[0]?.textContent.replace(/\s+/g, ' ').trim() || '';
      const c1 = r.cells[1]?.textContent.replace(/\s+/g, ' ').trim() || '';
      const origen = (c0.match(/^(.+?) ->/) || [])[1] || '';
      const destino = (c1.match(/^(.+?)(?= \d|$)/) || [])[1] || '';
      const km = num((txt.match(/([\d.]+) km/) || [])[1]);
      // Banderas de origen y destino: su número es el del país (el mismo que el de la estación de la corporación)
      const bandera = (celda) => ((celda?.querySelector('img[src*="flags"]')?.getAttribute('src') || '').match(/(\d+)\.png/) || [])[1] || '';
      const tipo = (txt.match(/(Defecto|Contenedor|Volquete|Refrigerado|Líquido|Bajo|Químico|Radioactivo|Pesado)/) || [])[1] || '';
      return { n, numero, estado, origen, destino, km, tipo, paisOrigen: bandera(r.cells[0]), paisDestino: bandera(r.cells[1]), fila: r };
    }).filter((c, i, a) => c.n && a.findIndex((x) => x.n === c.n) === i);
  }
  const esPendiente = (c) => CFG.estadosPendientes.includes(c.estado);
  // Cargas sin camión o remolque disponible en origen: se saltan durante 5 minutos
  // Valor: { t, falta } (o solo la hora, de versiones anteriores). Se vacía al descargar o terminar, que libera recursos.
  const sinRecursos = () => {
    const ahora = Date.now();
    return Object.fromEntries(Object.entries(store.get('sinRecursos', {}))
      .map(([k, v]) => [k, typeof v === 'number' ? { t: v, falta: '?' } : v])
      .filter(([, v]) => ahora - v.t < 5 * 60 * 1000));
  };
  // Fase del bloque en el que estás trabajando (la de la última acción que hiciste en una carga)
  const faseRonda = () => store.get('faseRonda', null);
  // Elige la siguiente carga: misma fase del bloque si quedan; si no, la fase más avanzada con cargas
  function elegirSiguiente(cargas, actual, fase) {
    const saltar = sinRecursos();
    // Se busca a partir de la carga actual (en el orden del almacén) y se da la vuelta: nunca se retrocede a una anterior
    const i = cargas.findIndex((c) => c.n === actual);
    const orden = i < 0 ? cargas : [...cargas.slice(i + 1), ...cargas.slice(0, i)];
    const cand = orden.filter((c) => esPendiente(c) && c.n !== actual && !saltar[c.n]);
    if (fase && cand.some((c) => c.estado === fase)) return cand.find((c) => c.estado === fase);
    // Acabado el bloque, por orden:
    // 1) lo que se puede hacer ya y no depende de nada: terminar, descargar, mandar a conducir
    // 2) si hay camiones descargando, esperar a la primera (al terminar libera camión y remolque para las aceptadas)
    // 3) las aceptadas
    // 4) si solo quedan cargas cargándose, esperar a la primera
    const esperar = (estado) => {
      const c = cargas.find((x) => x.estado === estado && x.n !== actual);
      return c ? { ...c, esperando: true } : null;
    };
    const fases = CFG.ordenFases.filter((f) => f !== 'Aceptado');
    for (const f of fases) { const c = cand.find((x) => x.estado === f); if (c) return c; }
    const descargando = esperar('Descargando');
    if (descargando) return descargando;
    const aceptada = cand.find((x) => x.estado === 'Aceptado');
    if (aceptada) return aceptada;
    return esperar('Cargando') || cand[0];
  }

  // ===== 4.2 Vuelta desde el Almacén: cada Espacio hace la acción de la siguiente carga sin abrir su página =====
  // Son las mismas llamadas que hacen los botones de la carga (ajax/freight_*.php con el token de la sesión).
  // Aceptado: un Espacio asigna lo que falte (empleado, camión, remolque, como «Asignar todo») y otro la carga.
  const ACCION_LISTA = {
    Llegado: { php: 'freight_unloading', txt: 'descargar', despues: 'Descargando' },
    Descargado: { php: 'freight_finish', txt: 'terminar', despues: 'Terminado' },
    Cargado: { php: 'freight_driving', txt: 'conducir', despues: 'Conduciendo' },
  };
  const ASIGNAR_PHP = { Empleados: 'freight_autowhemployee', 'Camión': 'freight_autotruck', Remolque: 'freight_autotrailer' };
  // Llamada a una acción del juego, en la misma fila que las lecturas.
  // Si contesta mal pero sin decir por qué, es su freno por demasiadas acciones: se reintenta sola dos veces.
  async function llamarJuego(php, datos) {
    let tokenRenovado = false;
    for (let intento = 0; ; intento++) {
      const html = await llamarJuegoUnaVez(php, datos);
      // «Solicitud no válida» con token: el token es de la sesión y cambia al volver a entrar en el juego.
      // Se coge uno nuevo de la ficha de la carga y se repite una vez.
      if (!tokenRenovado && 'token' in datos && /solicitud no v[aá]lida/i.test(html || '')) {
        tokenRenovado = true;
        const n = datos.f || datos.n;
        const nuevo = await tokenJuego(await cargarDoc(n ? `index.php?a=freight&n=${n}` : 'index.php?a=warehouse'));
        if (nuevo && nuevo !== datos.token) { apuntarRespuesta(`${php} (token caducado: renovado)`, html); datos = { ...datos, token: nuevo }; intento--; continue; }
        return html;
      }
      if (!respuestaMala(html) || textoRespuesta(html) || intento >= 2) return html;
      apuntarRespuesta(`${php} (frenado, reintento ${intento + 1})`, html);
      await esperarMs(1500 * (intento + 1));
    }
  }
  const llamarJuegoUnaVez = (php, datos) => peticion(`ajax/${php}.php?${new URLSearchParams(datos)}`, { headers: AJAX }, { accion: true });
  // La respuesta del juego es un trozo de HTML para su «#status». Bien: «reloadPage()» a secas (o un aviso
  // «Success»); mal: deja el aviso en localStorage.setItem("Error"/"Warning", "texto") o pinta una alerta roja
  // Algunas acciones (terminar) contestan en JSON: {"error":"SUCCESS","fullerror":"Exitoso"} o el error
  const jsonRespuesta = (txt) => { try { const j = JSON.parse(txt); return j && typeof j === 'object' && 'error' in j ? j : null; } catch (e) { return null; } };
  const textoRespuesta = (html) => {
    const j = jsonRespuesta(html);
    if (j) return j.fullerror || j.error;
    const m = String(html).match(/setItem\(\s*["'](?:Error|Warning|Info)["']\s*,\s*["']([^"']+)["']/);
    if (m) return m[1];
    const d = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    d.querySelectorAll('script').forEach((x) => x.remove());
    return d.body.textContent.replace(/\s+/g, ' ').trim();
  };
  const respuestaMala = (html) => (jsonRespuesta(html) ? jsonRespuesta(html).error !== 'SUCCESS' : /setItem\(\s*["'](Error|Warning)["']|alert-(danger|warning)|toastr\.(error|warning)/i.test(html));
  function apuntarRespuesta(php, html) {
    const r = store.get('respuestasJuego', []);
    r.unshift({ php, t: Date.now(), html: String(html).slice(0, 400) });
    store.set('respuestasJuego', r.slice(0, 15));
  }
  // Combustible del camión asignado frente a lo que gasta el viaje, leído de la página de la carga
  function combustibleDeCarga(doc) {
    const t = doc.body.textContent.replace(/\s+/g, ' ');
    const dep = t.match(/Combustible: ([\d.]+) ?\/ ?([\d.]+) L/);
    const gasto = num((t.match(/Combustible € ?[\d.,]+ ([\d.]+) L/) || [])[1]);
    if (!dep || !isFinite(gasto)) return null;
    // Si el camión está repostando, la página aún enseña lo de antes: acabará con el depósito lleno
    const repostando = /Repostando/.test(t.slice(t.indexOf('Combustible:'), t.indexOf('Combustible:') + 300));
    return { lleva: repostando ? num(dep[2]) : num(dep[1]), cabe: num(dep[2]), gasto, repostando };
  }
  // Camión de cada carga, apuntado al mandarla a conducir: al llegar, la ficha de la carga ya no lo enseña
  function apuntarCamion(n, t) {
    if (!t) return;
    const todo = store.get('camionCarga', {});
    Object.keys(todo).forEach((k) => { if (Date.now() - todo[k].tm > 6 * 3600000) delete todo[k]; }); // 6 h de sobra
    todo[n] = { t, tm: Date.now() };
    store.set('camionCarga', todo);
  }
  function apuntarCombustible(n, c) {
    if (!c) return;
    const todo = store.get('combustibleCarga', {});
    Object.keys(todo).forEach((k) => { if (Date.now() - todo[k].t > 2 * 86400000) delete todo[k]; });
    todo[n] = { ...c, t: Date.now() };
    store.set('combustibleCarga', todo);
  }
  async function tokenJuego(doc) {
    const desde = (d) => ((d.documentElement?.innerHTML || '').match(/token:\s*"([^"]+)"/) || [])[1];
    const t = doc && desde(doc);
    if (t) { store.set('tokenJuego', t); return t; }
    return store.get('tokenJuego', null);
  }
  // ===== 4.3 Descanso: camioneros cansados =====
  // Con el premium de tiempos los viajes son tan cortos que no les da tiempo a recuperar durante el viaje
  // y llegan a no poder conducir. Dormir (1,5 min con el premium) los deja al 100 %. Una pulsación = uno.
  // Dormir tarda en proporción a lo que le falta: medido con el premium, ~1,85 s por cada % (50 % → 1:31, 62 % → 1:10)
  const SEG_POR_PCT_DORMIR = 1.85;
  const segDormir = (energia) => Math.round((100 - (isFinite(energia) ? energia : 50)) * SEG_POR_PCT_DORMIR * (CFG.factorAcciones / 0.25));
  // { id del empleado: hora a la que despierta }
  const dormidos = () => Object.fromEntries(Object.entries(store.get('dormidos', {})).filter(([, t]) => t > Date.now() - 60 * 1000));
  async function camionerosCansados(forzar = false) {
    const c = store.get('cansados', null);
    if (!forzar && c && Date.now() - c.t < 30 * 1000) return c.lista.filter((x) => !dormidos()[x.e]);
    const todos = [];
    for (let p = 1; p <= 20; p++) {
      const nuevos = leerPersonal(await cargarDoc(`index.php?a=employees&ptruckers=${p}&pwhemployees=${p}`)).filter((x) => x.e && !todos.some((y) => y.e === x.e));
      if (!nuevos.length) break;
      todos.push(...nuevos);
    }
    const lista = todos.filter((x) => x.rol === 'Camionero' && x.acc === 'Nada' && isFinite(x.energia) && x.energia < CFG.dormirBajoPct)
      .map(({ fila, ...x }) => x).sort((a, b) => a.energia - b.energia);
    store.set('cansados', { t: Date.now(), lista });
    return lista.filter((x) => !dormidos()[x.e]);
  }
  async function dormirEmpleado(e, energia) {
    const html = await llamarJuego('employee_sleep', { e });
    apuntarRespuesta('employee_sleep', html);
    const ok = /setItem\(\s*["']Success/.test(html) && !respuestaMala(html);
    if (ok) store.set('dormidos', { ...dormidos(), [e]: Date.now() + segDormir(energia) * 1000 });
    return { ok, txt: textoRespuesta(html) };
  }
  // Segundos que faltan para que se despierte el último que mandaste a dormir (dura ~95 s con el premium)
  const despiertanEn = () => {
    const ts = Object.values(dormidos());
    return ts.length ? Math.max(0, Math.round((Math.max(...ts) - Date.now()) / 1000)) : 0;
  };

  // Aviso grande arriba en el centro: qué acción extra se está haciendo y cómo ha ido (se va solo)
  function cartel(texto, color = '#0ea5e9', ms = 2500) {
    let c = document.getElementById('lth-cartel');
    if (!c) {
      c = document.createElement('div');
      c.id = 'lth-cartel';
      c.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:100000;padding:10px 18px;border-radius:10px;' +
        'font:600 16px system-ui,sans-serif;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:opacity .3s;pointer-events:none;max-width:80vw;text-align:center';
      document.body.appendChild(c);
    }
    c.innerHTML = texto;
    c.style.background = color;
    c.style.opacity = '1';
    clearTimeout(c._t);
    if (ms) c._t = setTimeout(() => { c.style.opacity = '0'; }, ms);
  }
  // Colores de las acciones extra (también en la línea del panel)
  const COLOR_EXTRA = { comb: '#ea580c', neum: '#ca8a04', dormir: '#7c3aed', coger: '#0284c7', ok: '#16a34a', mal: '#dc2626' };
  const pintarLinea = (el, color) => { el.style.background = color ? `${color}33` : ''; el.style.borderLeft = color ? `4px solid ${color}` : ''; el.style.paddingLeft = color ? '6px' : ''; };

  // ===== 4.4 Viajes disponibles leídos por detrás (para cogerlos desde el Almacén) =====
  async function viajesDisponibles(forzar = false) {
    const c = store.get('viajesDisp', null);
    if (!forzar && c && Date.now() - c.t < 60 * 1000) return c.lista;
    const doc = await cargarDoc('index.php?a=trips');
    const lista = [];
    doc.querySelectorAll('table').forEach((tb) => {
      const cab = [...(tb.rows[0]?.cells || [])].map((x) => x.textContent.trim());
      const iG = cab.findIndex((h) => /Ganancias/i.test(h)), iD = cab.findIndex((h) => /Distancia/i.test(h));
      const iS = cab.findIndex((h) => /Salida/i.test(h)), iDe = cab.findIndex((h) => /Destino/i.test(h)), iT = cab.findIndex((h) => /Tipo/i.test(h));
      if (iG < 0 || iD < 0 || iS < 0) return;
      [...tb.rows].slice(1).forEach((r) => {
        const id = r.querySelector('input[name="freight[]"]')?.value;
        const pago = num(r.cells[iG]?.textContent), km = num(r.cells[iD]?.textContent);
        if (!id || !isFinite(pago) || !isFinite(km) || lista.some((x) => x.id === id)) return;
        const neto = netoViaje(pago, km);
        const minutos = CFG.minutosFijos * CFG.factorAcciones + km * CFG.minutosPorKm * CFG.factorConduccion;
        lista.push({ id, salida: r.cells[iS].textContent.trim(), destino: r.cells[iDe]?.textContent.trim(), tipo: r.cells[iT]?.textContent.trim(), km, pago, neto, porMin: neto / minutosCiclo(km, minutos) });
      });
    });
    store.set('viajesDisp', { t: Date.now(), lista });
    aprenderKm(lista);
    return lista;
  }
  // Pausa de coger viajes desde el Almacén (P): se mira en cada paso, también justo antes de aceptar
  const cogerPausado = () => store.get('cogerPausado', false);
  async function aceptarViaje(id) {
    if (cogerPausado()) return { ok: false, pausado: true, txt: 'coger viajes está en pausa' };
    // Como el formulario de Viajes: POST con freight[]=id
    const txt = await peticion('ajax/trip_accept.php', {
      method: 'POST',
      headers: { ...AJAX, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: new URLSearchParams([['freight[]', id]]).toString(),
    }, { accion: true });
    apuntarRespuesta('trip_accept', txt);
    const j = jsonRespuesta(txt);
    return { ok: !!j && /FREIGHT_ACCEPTED/.test(j.error), txt: j?.fullerror || textoRespuesta(txt) };
  }
  // Camión y camionero de una carga (de su página): para arreglar bloqueos sin cambiar de pantalla
  function camionDeCarga(doc) {
    const html = doc.documentElement.innerHTML;
    const t = (html.match(/garage_truck&(?:amp;)?t=(\d+)/) || [])[1] || null;
    let e = null, energia = NaN;
    doc.querySelectorAll('[onclick*="employees_select"], a[href*="employees_select"]').forEach((a) => {
      if (e) return;
      let c = a;
      for (let i = 0; i < 4 && c.parentElement; i++) c = c.parentElement;
      const txt = c.textContent.replace(/\s+/g, ' ');
      if (/Camionero [\d.]+/.test(txt) || /Nombre Camionero/.test(txt)) {
        e = ((a.getAttribute('onclick') || a.getAttribute('href') || '').match(/e=(\d+)/) || [])[1];
        energia = num((txt.match(/Despierto (\d+) ?%/) || [])[1]);
      }
    });
    return { t, e, energia };
  }
  async function repostarCamion(t) {
    const html = await llamarJuego('fuelstation_refuelc', { x: t, p: 1, returnfr: 0 });
    apuntarRespuesta('fuelstation_refuelc', html);
    return { ok: !respuestaMala(html), txt: textoRespuesta(html) };
  }
  // Comprar un juego en la Tienda general (como su botón «Comprar»: objeto 7 = invierno, 8 = verano)
  async function comprarNeumatico(tipo) {
    const q = new URLSearchParams({ object: tipo === 'Invierno' ? 7 : 8, action: 'buy', moneychange: '0' });
    const txt = await peticion(`ajax/shop_buy.php?${q}`, { headers: AJAX }, { accion: true });
    apuntarRespuesta('shop_buy', txt);
    let j = null;
    try { j = JSON.parse(txt); } catch (e) { /* no JSON */ }
    // El juego contesta con errortype «Info» también cuando la compra sale bien (con el nuevo número en
    // «newamount»): solo es fallo si es Error/Warning o el texto habla de dinero o de no poder
    const texto = j?.completeerror || j?.error || textoRespuesta(txt);
    // «Objeto comprado» = bien, venga con el tipo de aviso que venga
    const mal = !/comprad/i.test(texto || '') && (!j || /^(Error|Warning|Danger)$/i.test(j.errortype || '') || (!('newamount' in j) && /no (tienes|puedes|hay)|insuficiente|dinero/i.test(texto || '')));
    return { ok: !mal, txt: texto };
  }
  // Juego de la reserva que vale para montar: del tipo que toca, por encima del mínimo para montar y mejor que
  // el que lleva (un 8 % de la reserva no saca de un apuro a un camión al 10 %)
  const NEUM_MONTAR = 40;
  const juegoUtil = (lista, tipo, minimo) => {
    const lleva = lista.find((x) => x.actual);
    return lista.filter((x) => !x.actual && x.id && x.tipo === tipo && x.pct >= minimo && (!lleva || lleva.tipo !== tipo || x.pct > lleva.pct))
      .sort((a, b) => b.pct - a.pct)[0];
  };
  // Vender un juego de la reserva (lo mismo que el botón «Vender» de Garaje → Neumáticos)
  async function venderNeumatico(id) {
    const txt = await peticion('ajax/company_tires_sell.php', {
      method: 'POST',
      headers: { ...AJAX, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: new URLSearchParams({ 'sell-tires-id': id, 'sell-tires': '', moneychange: '0' }).toString(),
    }, { accion: true });
    apuntarRespuesta('company_tires_sell', txt);
    try { return JSON.parse(txt).error === 'SUCCESS'; } catch (e) { return false; }
  }
  // Los juegos gastados de la reserva no sirven para nada: se venden (al % que tengan) para que no estorben
  async function venderGastadosDe(lista) {
    if (!CFG.venderGastados) return 0;
    let n = 0;
    for (const x of lista.filter((y) => !y.actual && y.id && y.pct < NEUM_MIN)) if (await venderNeumatico(x.id)) n++;
    return n;
  }
  // nuevo: comprar y montar uno nuevo sin mirar la reserva (si ya se montó uno y aun así no salía)
  // lista: la página de neumáticos del camión ya leída (para no leerla dos veces)
  async function neumaticosCamion(t, { nuevo = false, lista: leida = null } = {}) {
    const tipo = tipoTxt(tipoNeumaticoQueToca());
    let lista = leida || leerNeumaticosCamion(await cargarDoc(`index.php?a=garage_truck_wtires&t=${t}`));
    let mejor = nuevo ? null : juegoUtil(lista, tipo, NEUM_MONTAR);
    let comprado = false;
    if (!mejor) {
      // Sin reserva: se compra un juego (2.000 €) y se monta en la misma pulsación
      const c = await comprarNeumatico(tipo);
      if (!c.ok) return { ok: false, sinStock: true, txt: `no hay juegos de ${tipo.toLowerCase()} y no pude comprar: ${c.txt || '?'}` };
      comprado = true;
      // El juego tarda un instante en ponerlo en el almacén: se mira hasta 3 veces
      for (let i = 0; i < 3 && !mejor; i++) {
        if (i) await esperarMs(700);
        lista = leerNeumaticosCamion(await cargarDoc(`index.php?a=garage_truck_wtires&t=${t}`));
        // El recién comprado es el de más %; si hay varios nuevos, cualquiera vale
        mejor = juegoUtil(lista, tipo, 90);
      }
      if (!mejor) return { ok: false, sinStock: true, txt: `compré un juego de ${tipo.toLowerCase()} pero no aparece aún: Espacio otra vez` };
    }
    const html = await llamarJuego('garage_tireswitch', { truckid: t, tireid: mejor.id });
    apuntarRespuesta('garage_tireswitch', html);
    const ok = !respuestaMala(html);
    if (ok) store.set('neumaticosT', { ...neumaticosT(), [t]: { tipo: mejor.tipo, pct: mejor.pct, t: Date.now() } });
    const vendidos = ok ? await venderGastadosDe(lista) : 0;
    return { ok, txt: ok ? `${comprado ? 'comprado y ' : ''}${mejor.tipo.toLowerCase()} al ${mejor.pct} % montado${vendidos ? ` · ${vendidos} gastado(s) vendido(s)` : ''}` : textoRespuesta(html) };
  }

  function vueltaDesdeLista(cargas) {
    const saltadasAqui = new Set();
    const aplazadas = {}; // carga → hora hasta la que no se vuelve a intentar (frenadas, camioneros durmiendo)
    const info = nota('');
    // Bloqueos: por qué no ha podido salir cada carga, y cómo arreglarlo (botón o Espacio al final)
    const cajaBloq = nota('');
    const bloq = { combustible: new Set(), neumaticos: new Map(), descanso: new Set(), otros: new Map() };
    const hayBloqueos = () => bloq.combustible.size + bloq.neumaticos.size + bloq.descanso.size > 0;
    function arreglar(cual) {
      const que = cual || (bloq.neumaticos.size ? 'neumaticos' : bloq.combustible.size ? 'combustible' : bloq.descanso.size ? 'descanso' : null);
      if (que === 'neumaticos') {
        const gastados = [...bloq.neumaticos.entries()].map(([t, g]) => ({ t, ...g }));
        cajaBloq.innerHTML += '<br><span class="lth-dim">Comprobando almacén de neumáticos…</span>';
        prepararPlanNeumaticos(gastados).then(irConPlan);
      } else if (que === 'combustible') {
        store.set('repostarParaDescargar', Date.now()); // al acabar de repostar, el Espacio vuelve aquí
        location.href = 'index.php?a=fuelstation';
      } else if (que === 'descanso') buscarCansados();
    }
    function pintarBloqueos() {
      const filas = [];
      if (bloq.neumaticos.size) filas.push(['neumaticos', `🛞 <b>${bloq.neumaticos.size}</b> sin neumáticos para salir (${[...bloq.neumaticos.values()].map((g) => `${g.nombre} ${isFinite(g.pct) ? `${g.pct} %` : ''}`).join(', ')})`, 'Cambiarlos (y comprar si faltan)']);
      if (bloq.combustible.size) filas.push(['combustible', `⛽ <b>${bloq.combustible.size}</b> sin combustible para el viaje`, 'Ir a repostar (vuelve aquí)']);
      if (bloq.descanso.size) filas.push(['descanso', `😴 <b>${bloq.descanso.size}</b> con el camionero sin descanso`, 'Mandar a dormir a los cansados']);
      const otros = [...bloq.otros.values()];
      cajaBloq.innerHTML = !filas.length && !otros.length ? '' : '<b>Bloqueadas</b>' +
        filas.map(([k, txt, acc]) => `<br>${txt} <button data-arreglar="${k}" style="margin-left:4px;background:#0ea5e9;color:#fff;border:0;border-radius:4px;padding:1px 6px;cursor:pointer">${acc}</button>`).join('') +
        (otros.length ? `<br><span class="lth-mal">✗ ${otros.length} otra(s)</span>: ${[...new Set(otros)].slice(0, 3).join(' · ')}` : '');
      cajaBloq.querySelectorAll('[data-arreglar]').forEach((x) => { x.onclick = () => arreglar(x.dataset.arreglar); });
    }
    let ocupado = false, actual = null, espera = null;
    // Arreglos pendientes (un Espacio cada uno): repostar, neumáticos, dormir al camionero de una carga bloqueada
    const porArreglar = [];
    const neumMontados = new Set(); // camiones a los que ya se les cambió el juego en esta página
    // Hueco real por ciudad para coger viajes, sin cachés (todo leído al momento: garaje, camioneros, remolques y,
    // lo último, el Almacén). Un camión cuenta en una ciudad si el garaje lo ve aparcado allí y no tiene una carga
    // que sale de allí (cargando/cargado); los que llegan con carga cuentan cuando ya han llegado, no antes
    // (salvo el ajuste «contar los que vienen de camino»). Además hay un tope global: camiones totales menos los
    // que llevan carga menos todas las aceptadas, para que nunca se acepten más cargas que camiones existen.
    let cupos = {};
    let cuposTipo = {};      // por ciudad: { tipo de remolque: remolques libres }
    let capacidad = {};      // por ciudad: { max, tipo: {tipo: n}, idsFuera: Set } en la última lectura completa
    let presupuesto = 0;     // tope global de viajes que aún se pueden coger
    let totalCamiones = 0;
    let cuposLeidos = 0;
    let cogidosDesdeLectura = {}; // por ciudad: { total, porTipo: {} } aceptados por el script tras la lectura completa
    const pausadoCoger = cogerPausado;
    const puedeCoger = () => CFG.viajesDesdeAlmacen && !pausadoCoger() && Object.keys(cupos).length > 0;
    const OCUPAN = ['Cargando', 'Cargado', 'Conduciendo'];
    const LLEGADAS = ['Llegado', 'Descargando', 'Descargado'];
    const contarPor = (lista, campo) => { const o = {}; lista.forEach((c) => { if (c[campo]) o[c[campo]] = (o[c[campo]] || 0) + 1; }); return o; };
    const leerCupos = async () => {
      const sinCoger = !CFG.viajesDesdeAlmacen || pausadoCoger();
      if (sinCoger && !CFG.avisoHuerfanas) { cupos = {}; presupuesto = 0; return; }
      try {
        // Sin coger viajes basta con lo guardado (para el aviso de cargas sin camión): menos lecturas.
        // Leer el garaje y los remolques lleva varios segundos: un camión que arranca a conducir mientras tanto
        // sale «aparcado» en el garaje pero «conduciendo» en el Almacén, y contaría como libre. Por eso el Almacén
        // se lee antes y después: lo que se ha puesto en marcha entre las dos lecturas se resta de su salida
        const antes = sinCoger ? null : Object.fromEntries(leerCargas(await cargarDoc('index.php?a=warehouse')).map((c) => [c.n, c.estado]));
        const { camiones, personal } = await datosFlota(!sinCoger);
        const remolques = await remolquesFlota(!sinCoger);
        const ya = leerCargas(await cargarDoc('index.php?a=warehouse'));
        const arrancadas = antes ? ya.filter((c) => c.estado === 'Conduciendo' && antes[c.n] && antes[c.n] !== 'Conduciendo') : [];
        pintarHuerfanas(ya, camiones);
        if (sinCoger) { cupos = {}; presupuesto = 0; return; }
        const conVehiculo = ya.filter((c) => OCUPAN.includes(c.estado));
        const aceptadas = ya.filter((c) => c.estado === 'Aceptado');
        totalCamiones = camiones.length;
        presupuesto = totalCamiones - conVehiculo.length - aceptadas.length;
        const aparcado = (x) => x.loc && x.loc !== 'En camino';
        const saliendo = contarPor(ya.filter((c) => ['Cargando', 'Cargado'].includes(c.estado)), 'origen');
        const llegados = contarPor(ya.filter((c) => LLEGADAS.includes(c.estado)), 'destino');
        const vienen = CFG.contarLlegando ? contarPor(ya.filter((c) => c.estado === 'Conduciendo'), 'destino') : {};
        const camAqui = contarPor(camiones.filter(aparcado), 'loc');
        arrancadas.forEach((c) => { if (camAqui[c.origen] > 0) camAqui[c.origen]--; });
        // Camioneros: parados o durmiendo (vuelven en un minuto), más los de las cargas ya llegadas (quedan libres allí)
        const chofer = contarPor(personal.filter((e) => e.rol === 'Camionero' && ['Nada', 'Durmiendo'].includes(e.acc)), 'loc');
        const ciudades = new Set([...Object.keys(camAqui), ...Object.keys(vienen)]);
        capacidad = {};
        cupos = {};
        cuposTipo = {};
        ciudades.forEach((x) => {
          const sal = (c) => c.origen === x && ['Cargando', 'Cargado'].includes(c.estado);
          const camionesX = Math.max(0, (camAqui[x] || 0) - (saliendo[x] || 0)) + (vienen[x] || 0);
          const chofX = (chofer[x] || 0) + (llegados[x] || 0) + (vienen[x] || 0);
          // Remolques por tipo, con la misma regla que los camiones
          const tipo = {};
          remolques.filter((r) => aparcado(r) && r.loc === x).forEach((r) => { tipo[r.tipo] = (tipo[r.tipo] || 0) + 1; });
          ya.filter(sal).forEach((c) => { if (c.tipo) tipo[c.tipo] = (tipo[c.tipo] || 0) - 1; });
          arrancadas.filter((c) => c.origen === x && c.tipo).forEach((c) => { tipo[c.tipo] = (tipo[c.tipo] || 0) - 1; });
          if (CFG.contarLlegando) ya.filter((c) => c.estado === 'Conduciendo' && c.destino === x && c.tipo).forEach((c) => { tipo[c.tipo] = (tipo[c.tipo] || 0) + 1; });
          aceptadas.filter((c) => c.origen === x && c.tipo).forEach((c) => { tipo[c.tipo] = (tipo[c.tipo] || 0) - 1; });
          const max = Math.min(camionesX, chofX);
          // Las cargas de esta ciudad que ya tenían vehículo al leer: las que salgan después restan
          const idsFuera = new Set(ya.filter((c) => c.origen === x && c.estado !== 'Aceptado').map((c) => c.n));
          capacidad[x] = {
            max, tipo, idsFuera,
            acept: contarPor(aceptadas.filter((c) => c.origen === x), 'tipo'),
            aceptIds: new Set(aceptadas.filter((c) => c.origen === x).map((c) => c.n)),
          };
          // Hueco por tipo de remolque: en una ciudad con remolques de dos tipos, cada viaje va con el suyo
          const porTipo = Object.fromEntries(Object.entries(tipo).filter(([, k]) => k > 0));
          const n = Math.min(max - aceptadas.filter((c) => c.origen === x).length, Object.values(porTipo).reduce((a, b) => a + b, 0));
          if (n > 0) { cupos[x] = n; cuposTipo[x] = porTipo; }
        });
        // En vuelta a casa, los camiones que ya están en la sede se quedan allí
        if (modoCasa()) { const k = Object.keys(cupos).find((x) => normCiudad(x) === normCiudad(CFG.ciudadSede)); if (k) delete cupos[k]; }
        // El tope global manda sobre la suma de las ciudades
        if (presupuesto <= 0 || pausadoCoger()) cupos = {}; // la pausa puede llegar mientras se leía
        cuposLeidos = Date.now();
        cogidosDesdeLectura = {};
        console.debug('[LTH] hueco para coger viajes', { cupos, presupuesto, totalCamiones, capacidad });
      } catch (e) { console.error('[LTH]', e); cupos = {}; presupuesto = 0; }
    };
    // Cargas aceptadas que no tienen camión: en su ciudad no hay camiones libres (aparcados y sin carga que salga
    // de allí) ni van de camino suficientes. Botón para llevar los que faltan (ruta calculada en Viajes)
    const cajaHuerf = nota('');
    const cajaCasa = nota('');
    const pintarCasa = (camiones) => {
      if (!modoCasa()) { cajaCasa.innerHTML = ''; return; }
      const enCasa = camiones.filter((x) => normCiudad(x.loc) === normCiudad(CFG.ciudadSede)).length;
      cajaCasa.innerHTML = `🏠 <b>Vuelta a casa</b>: en ${CFG.ciudadSede} <b>${enCasa}</b> de ${camiones.length} camiones` +
        `<br><b>Espacio</b> como siempre: cuando un camión queda libre, el Espacio coge su siguiente viaje hacia ${CFG.ciudadSede} (directo, o el que más acerca, o el primer tramo de una ruta)` +
        `<br><span class="lth-dim">Los que llegan a ${CFG.ciudadSede} se quedan quietos · C: quitar el modo</span>`;
    };
    const pintarHuerfanas = (ya, camiones) => {
      pintarCasa(camiones);
      if (!CFG.avisoHuerfanas) { cajaHuerf.innerHTML = ''; return; }
      const aparcados = contarPor(camiones.filter((x) => x.loc && x.loc !== 'En camino'), 'loc');
      const salen = contarPor(ya.filter((c) => ['Cargando', 'Cargado'].includes(c.estado)), 'origen');
      const vienen = contarPor(ya.filter((c) => c.estado === 'Conduciendo'), 'destino');
      const acept = contarPor(ya.filter((c) => c.estado === 'Aceptado'), 'origen');
      const falta = Object.entries(acept).map(([x, n]) => [x, n - Math.max(0, (aparcados[x] || 0) - (salen[x] || 0)) - (vienen[x] || 0)]).filter(([, n]) => n > 0)
        .sort((a, b) => b[1] - a[1]);
      if (!falta.length) { cajaHuerf.innerHTML = ''; return; }
      cajaHuerf.innerHTML = `🧭 <b>Cargas sin camión</b> <span class="lth-dim">(ni libre allí ni de camino)</span>` +
        falta.map(([x, n]) => `<br>${x}: <b>${n}</b> <button data-huerf="${x}" data-n="${n}" style="margin-left:4px;background:#0ea5e9;color:#fff;border:0;border-radius:4px;padding:1px 6px;cursor:pointer">Llevar ${n} camión(es)</button>`).join('') +
        (store.get('planCasa', null) ? '<br><span class="lth-dim">Ojo: sustituye la ruta que tienes en Viajes</span>' : '');
      cajaHuerf.querySelectorAll('[data-huerf]').forEach((b) => {
        b.onclick = () => {
          store.set('planPendiente', { t: Date.now(), destino: b.dataset.huerf, camiones: Number(b.dataset.n), tipo: CFG.remolque, origen: null, motivo: 'cargas sin camión' });
          location.href = 'index.php?a=trips';
        };
      });
    };
    // Justo antes de aceptar: una lectura del Almacén para ver lo que ha cambiado desde la lectura completa
    // (cargas aceptadas en otra pestaña o en Viajes, camiones que han salido de la ciudad). Solo resta, nunca suma.
    const huecoAhora = async (ciudad, tipoViaje) => {
      const cap = capacidad[ciudad];
      if (!cap) return { n: 0, txt: 'sin datos de la ciudad' };
      const ya = leerCargas(await cargarDoc('index.php?a=warehouse'));
      const aceptadas = ya.filter((c) => c.estado === 'Aceptado');
      const global = totalCamiones - ya.filter((c) => OCUPAN.includes(c.estado)).length - aceptadas.length;
      if (global <= 0) return { n: 0, txt: `ya hay tantas cargas como camiones (${totalCamiones})` };
      // Lo gastado desde la lectura completa, sin depender de que las cargas sigan en la lista (con los tiempos
      // −75 % una carga puede salir y TERMINAR entre dos comprobaciones, y al terminar desaparece del Almacén):
      // las aceptadas de entonces ya tienen su camión (sigan aceptadas, en marcha o terminadas), y las nuevas son
      // las aceptadas de ahora que no estaban, o las que ha cogido el script, lo que sea mayor
      const deAqui = aceptadas.filter((c) => c.origen === ciudad);
      const nuevas = deAqui.filter((c) => !cap.aceptIds.has(c.n));
      const yo = cogidosDesdeLectura[ciudad] || { total: 0, porTipo: {} };
      const camionesLibres = cap.max - cap.aceptIds.size - Math.max(nuevas.length, yo.total);
      if (!tipoViaje) return { n: 0, txt: 'no sé qué remolque pide el viaje' };
      const t = tipoViaje;
      // cap.tipo ya tiene restadas las aceptadas de entonces; se restan las nuevas de este tipo
      const rem = (cap.tipo[t] || 0) - Math.max(nuevas.filter((c) => c.tipo === t).length, yo.porTipo[t] || 0);
      const n = Math.min(camionesLibres, rem, global);
      return { n, txt: n > 0 ? '' : camionesLibres <= 0 ? `sin camión libre en ${ciudad}` : rem <= 0 ? `sin remolque ${t} libre en ${ciudad}` : 'sin hueco' };
    };
    // Tras llegar camiones (una carga pasa de «conduciendo» a «llegado») se vuelve a leer todo, agrupado:
    // como mucho una lectura completa cada 45 s
    let cuposProgramado = null;
    const leerCuposPronto = () => {
      if (cuposProgramado || pausadoCoger() || !CFG.viajesDesdeAlmacen) return;
      const ms = Math.max(5000, 45000 - (Date.now() - cuposLeidos));
      cuposProgramado = setTimeout(async () => { await leerCupos(); cuposProgramado = null; if (!ocupado && (!sig || sig.esperando || sig.reintentar)) sig = elegir(); }, ms);
    };
    let aceptadosAqui = 0;
    const marcar = (c, txt, color) => {
      c.fila.style.background = color;
      let b = c.fila.querySelector('.lth-lista');
      if (!b) { b = document.createElement('div'); b.className = 'lth-lista'; b.style.cssText = 'font-size:11px;font-weight:600'; c.fila.cells[0]?.appendChild(b); }
      b.textContent = txt;
    };
    // Escalonado: cada carga avanza en cuanto puede. Se lleva la cuenta de cuándo acaba cada espera
    // (los relojes de la lista al cargar la página; lo que hacemos, por los tiempos medidos) sin recargar.
    const PASA_A = { Cargando: 'Cargado', Descargando: 'Descargado', Conduciendo: 'Llegado' };
    const segRow = (c) => { const t = (c.fila.textContent.match(/(\d{2}):(\d{2}):(\d{2})/) || []).slice(1).map(Number); return t.length ? (t[0] * 60 + t[1]) * 60 + t[2] : null; };
    cargas.forEach((c) => { if (PASA_A[c.estado]) { const sg = segRow(c); if (sg !== null) c.listoEn = Date.now() + sg * 1000 + 1500; } });
    const segAccion = () => Math.round(54 * CFG.factorAcciones) + 2; // carga o descarga
    const segConducir = (c) => Math.round((isFinite(c.km) ? c.km : 1000) * CFG.minutosPorKm * 60 * CFG.factorConduccion) + 3;
    // Cuando toca, se relee el Almacén (una lectura) para saber el estado real: nunca se da nada por hecho
    let refrescando = false;
    const refrescar = async () => {
      if (refrescando) return;
      refrescando = true;
      try {
        const nuevas = Object.fromEntries(leerCargas(await cargarDoc('index.php?a=warehouse')).map((x) => [x.n, x]));
        cargas.forEach((c) => {
          const x = nuevas[c.n];
          if (!x) { c.estado = 'Terminado'; c.listoEn = null; return; }
          if (x.estado !== c.estado) {
            if (c.estado === 'Conduciendo') leerCuposPronto(); // ha llegado un camión: puede haber hueco nuevo
            c.estado = x.estado; marcar(c, `ahora: ${x.estado.toLowerCase()}`, '');
          }
          const sg = segRow(x);
          c.listoEn = PASA_A[c.estado] ? (sg !== null ? Date.now() + sg * 1000 + 1500 : Date.now() + 10000) : null;
        });
        guardarRonda(cargas);
      } catch (e) { console.error('[LTH]', e); }
      refrescando = false;
    };
    const ORDEN_ESC = ['Cargado', 'Descargado', 'Llegado', 'Aceptado']; // primero lo que pone dinero en marcha y libera camiones
    const elegirEscalonado = (lista) => {
      for (const f of ORDEN_ESC) {
        // Antes de asignar: si hay ciudades con camiones libres, coger viaje para ellas
        if (f === 'Aceptado' && puedeCoger()) return { coger: Object.entries(cupos).sort((p, q) => q[1] - p[1])[0][0] };
        const c = lista.find((x) => x.estado === f); if (c) return c;
      }
      if (puedeCoger()) return { coger: Object.entries(cupos).sort((p, q) => q[1] - p[1])[0][0] };
      return null;
    };
    const elegir = () => {
      const ahora = Date.now();
      // Lo primero, los arreglos de cargas bloqueadas (repostar, neumáticos, dormir)
      if (porArreglar.length) {
        const a = porArreglar[0];
        const que = { neum: '🛞 montar neumáticos', comb: '⛽ repostar (corporación)', dormir: '😴 mandar a dormir al camionero' }[a.tipo];
        info.innerHTML = `<b>Espacio</b>: ${que} de <b>#${a.c.numero}</b> (${a.c.origen})` + (porArreglar.length > 1 ? ` · ${porArreglar.length} por arreglar` : '') + '<br><span class="lth-dim">S: dejarla bloqueada</span>';
        pintarLinea(info, COLOR_EXTRA[a.tipo]);
        return { arreglo: a };
      }

      pintarLinea(info, null);
      const libres = cargas.filter((c) => !saltadasAqui.has(c.n) && !(aplazadas[c.n] > ahora));
      let s = CFG.vueltaEscalonada ? elegirEscalonado(libres) : elegirSiguiente(libres, actual, faseRonda());
      if (CFG.vueltaEscalonada && !s) {
        // Nada que hacer ya: esperar a la siguiente que termine su carga, descarga o viaje
        const prox = cargas.filter((c) => c.listoEn && !saltadasAqui.has(c.n)).sort((a, b) => a.listoEn - b.listoEn)[0];
        if (prox) s = { ...prox, esperando: true, escalonado: true };
      }
      const enEspera = Object.values(aplazadas).filter((t) => t > ahora);
      if (!s && enEspera.length) {
        const seg = Math.max(1, Math.round((Math.min(...enEspera) - ahora) / 1000));
        info.innerHTML = `⏸ ${enEspera.length} carga(s) en espera (camioneros durmiendo o el juego frenando) · la primera vuelve en ~${seg} s` +
          '<br><b>Espacio</b>: reintentarlas ya';
        clearTimeout(espera);
        espera = setTimeout(() => { sig = elegir(); }, seg * 1000 + 300);
        return { reintentar: true };
      }
      cargas.forEach((c) => { c.fila.style.outline = ''; });
      clearTimeout(espera);
      if (s && s.coger) {
        const ciudad = s.coger;
        info.innerHTML = `🚚 <b>${ciudad}</b>: hueco para ${cupos[ciudad]} · buscando el mejor viaje…`;
        viajesDisponibles().then((vs) => {
          const plan = store.get('planCasa', null);
          const deAqui = vs.filter((v) => normCiudad(v.salida) === normCiudad(ciudad));
          // Un tramo de la ruta planificada (con su tipo de remolque) manda; si no, el mejor de tu tipo de remolque
          const pendiente = (t) => tramoPendiente(plan, t);
          // Solo viajes de un tipo de remolque que tenga hueco en esta ciudad (nunca un tipo desconocido)
          const hayRemolque = (x) => x.tipo && (cuposTipo[ciudad]?.[x.tipo] || 0) > 0;
          if (modoCasa()) {
            distanciasACasa().then(async (D) => {
              let h = viajeHaciaCasa(deAqui.filter(hayRemolque), ciudad, D);
              // Sin viaje directo: si no hay ninguno que acerque, o ya está cerca (< 800 km), se busca una cadena de
              // viajes que llegue a casa (aunque el primer salto aleje un poco) y se coge su primer tramo
              const dX = kmACasa(D, ciudad);
              if (!h || (!/directo/.test(h.txt) && dX != null && dX < 800)) {
                for (const tipo of Object.keys(cuposTipo[ciudad] || {})) {
                  if (pausadoCoger() || sig?.coger !== ciudad) return;
                  info.innerHTML = `🏠 <b>${ciudad}</b>: buscando una ruta de varios viajes hasta ${CFG.ciudadSede}…`;
                  const r = await primerTramoACasa(ciudad, tipo, D, (t) => { info.innerHTML = `🏠 <b>${ciudad}</b>: ${t}`; }).catch(() => null);
                  if (r) { h = r; break; }
                }
              }
              if (pausadoCoger() || sig?.coger !== ciudad) return;
              if (!h) {
                delete cupos[ciudad];
                cartel(`🏠 ${ciudad}: ahora no hay viaje que acerque a ${CFG.ciudadSede} (se renuevan cada ~90 min)`, COLOR_EXTRA.mal, 3000);
                sig = elegir();
                return;
              }
              const v = h.v;
              sig = { coger: ciudad, viaje: v };
              pintarLinea(info, COLOR_EXTRA.coger);
              info.innerHTML = `<b>Espacio</b>: coger viaje <b>${v.salida} → ${v.destino}</b> · ${v.tipo} · ${fmt(v.km)} km · ${fmt(v.neto)} €<br>${h.txt}` +
                `<br><span class="lth-dim">Hueco en ${ciudad}: ${cupos[ciudad]} · S: no coger más aquí</span>`;
            }).catch(() => { delete cupos[ciudad]; sig = elegir(); });
            return;
          }
          const tramo = plan && deAqui.find((v) => hayRemolque(v) && (!plan.tipo || v.tipo === plan.tipo) && plan.tramos.some((t) => tramoClave(t) === tramoClave(v) && pendiente(t)));
          // Si no hay tramo: el mejor por minuto entre los tipos con hueco (primero el tuyo si empatan)
          const v = tramo || deAqui.filter(hayRemolque).sort((a, b) => b.porMin - a.porMin || (b.tipo === CFG.remolque) - (a.tipo === CFG.remolque))[0];
          if (!v) { delete cupos[ciudad]; sig = elegir(); return; }
          if (pausadoCoger() || sig?.coger !== ciudad) return; // pausado o ya se ha pasado a otra cosa mientras buscaba
          sig = { coger: ciudad, viaje: v };
          pintarLinea(info, COLOR_EXTRA.coger);
          info.innerHTML = `<b>Espacio</b>: coger viaje <b>${v.salida} → ${v.destino}</b> · ${v.tipo} · ${fmt(v.km)} km · ${fmt(v.neto)} € · ${fmt(v.porMin)}/min${tramo ? ' 📍 tramo de la ruta' : ''}` +
            `<br><span class="lth-dim">Hueco en ${ciudad}: ${cupos[ciudad]} (${Object.entries(cuposTipo[ciudad] || {}).map(([k, n]) => `${k} ${n}`).join(' · ')}) · S: no coger más aquí</span>`;
        }).catch(() => { delete cupos[ciudad]; sig = elegir(); });
        return { coger: ciudad };
      }
      if (!s && CFG.vueltaEscalonada) {
        // Nada pendiente: la lista se pone al día sola (recarga como mucho una vez por minuto) y luego
        // se vuelve a mirar el Almacén cada 30 s; en cuanto haya algo que hacer, se recarga para verlo
        const malas = saltadasAqui.size;
        if (hayBloqueos()) {
          info.innerHTML = '<span class="lth-mal">Solo quedan cargas bloqueadas</span><br><b>Espacio</b>: ir a arreglarlas (ver abajo)';
          return null;
        }
        info.innerHTML = '<span class="lth-ok">Nada pendiente ✓</span> · la lista se pone al día sola' +
          (pausadoCoger() && CFG.viajesDesdeAlmacen ? '<br>⏸ Coger viajes en pausa (P para reanudar)' : '') +
          (malas ? `<br><span class="lth-mal">${malas} sin hacer (en rojo)</span>` : '') + '<br><b>Espacio</b>: recargar ya';
        if (Date.now() - store.get('recargaVacia', 0) > 60 * 1000) {
          store.set('recargaVacia', Date.now());
          espera = setTimeout(() => location.reload(), 2500);
        } else {
          espera = setTimeout(async () => {
            await refrescar();
            const hay = elegirEscalonado(cargas.filter((c) => !saltadasAqui.has(c.n)));
            if (hay) location.reload(); else { sig = elegir(); }
          }, 30 * 1000);
        }
        return null;
      }
      if (!s) {
        const malas = saltadasAqui.size;
        info.innerHTML = (malas ? `Fin de la lista · <span class="lth-mal">${malas} sin hacer</span>` : '<span class="lth-ok">Fin de la lista ✓</span>') +
          '<br><b>Espacio</b>: recargar el Almacén (estados al día' + (malas ? ' y reintentar las que fallaron' : '') + ')';
        return null;
      }
      const c = cargas.find((x) => x.n === s.n);
      c.fila.style.outline = '3px solid #3b82f6';
      c.fila.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (s.esperando && s.escalonado) {
        const seg = Math.max(1, Math.round((s.listoEn - Date.now()) / 1000));
        info.innerHTML = `⏳ Siguiente lista: <b>#${c.numero}</b> (${c.estado.toLowerCase()} → ${PASA_A[c.estado]?.toLowerCase()}) en ~${seg} s` +
          '<br><span class="lth-dim">Sigue sola cuando toque · Espacio = mirar ya</span>';
        // Al llegar la hora se relee el Almacén y se sigue (si alguna aplazada vuelve antes, entonces)
        const aplz = Object.values(aplazadas).filter((t) => t > Date.now());
        const ms = Math.min(seg * 1000, ...(aplz.length ? [Math.min(...aplz) - Date.now() + 300] : []));
        espera = setTimeout(async () => { if (ms >= seg * 1000) await refrescar(); sig = elegir(); }, Math.max(500, ms));
        return { c, esperando: true };
      }
      if (s.esperando) {
        // Esperar a la que está descargando o cargando: el Almacén se recarga solo cuando acaba su tiempo
        const tiempo = (c.fila.textContent.match(/(\d{2}):(\d{2}):(\d{2})/) || []).slice(1).map(Number);
        const ms = tiempo.length ? ((tiempo[0] * 60 + tiempo[1]) * 60 + tiempo[2]) * 1000 + 3000 : 20000;
        espera = setTimeout(() => location.reload(), Math.max(5000, Math.min(ms, 30 * 60 * 1000)));
        info.innerHTML = `⏳ Esperando a <b>#${c.numero}</b> (${c.estado.toLowerCase()})${tiempo.length ? ` · ${c.fila.textContent.match(/\d{2}:\d{2}:\d{2}/)[0]}` : ''}<br><span class="lth-dim">La lista se recarga sola al acabar · Espacio = recargar ya</span>`;
        return { c, esperando: true };
      }
      const acc = c.estado === 'Aceptado' ? (c.asignada ? 'cargar' : 'asignar y cargar') : ACCION_LISTA[c.estado]?.txt;
      info.innerHTML = `<b>Espacio</b>: ${acc} <b>#${c.numero}</b> (${c.estado}${c.origen ? ` · ${c.origen}` : ''})<br><span class="lth-dim">O abrir la carga · S saltarla</span>`;
      return { c };
    };
    let sig = elegir();
    leerCupos().then(() => { if (!ocupado && (!sig || sig.esperando || sig.reintentar)) sig = elegir(); });
    // Antes de asignar y cargar: camioneros cansados → Espacio los manda a dormir, de uno en uno
    let cansados = [];
    const pintarDormir = () => {
      pintarLinea(info, COLOR_EXTRA.dormir);
      info.innerHTML = `😴 <b>${cansados.length}</b> camionero(s) por debajo del ${CFG.dormirBajoPct} % de descanso` +
        `<br><b>Espacio</b>: mandar a dormir a ${cansados[0].tipo || 'Camionero'} ${cansados[0].id} (${cansados[0].energia} %, ${cansados[0].loc})` +
        `<br><span class="lth-dim">Este duerme ~${segDormir(cansados[0].energia)} s y vuelve al 100 % · S: saltar el descanso</span>`;
    };
    const mirarCansancio = async () => {
      // Al empezar el bloque de cargar o el de conducir (el camionero ya asignado también puede dormir)
      const tocaMirar = (x) => x?.c && !x.esperando && ['Aceptado', 'Cargado'].includes(x.c.estado) && faseRonda() !== x.c.estado;
      if (!CFG.dormirBajoPct || !tocaMirar(sig)) return;
      // En escalonado las fases se alternan todo el rato: se mira como mucho cada 3 min
      if (CFG.vueltaEscalonada) { if (Date.now() - (store.get('miradoCansancio', 0)) < 3 * 60 * 1000) return; store.set('miradoCansancio', Date.now()); }
      try { cansados = await camionerosCansados(); } catch (e) { cansados = []; }
      if (cansados.length && tocaMirar(sig)) pintarDormir();
    };
    mirarCansancio();
    // En el modo lista ya no se va a la Estación de servicio antes de descargar: cada camión se reposta al terminar
    // su carga (y, si aun así no le llega, al ir a conducir). Antes las dos cosas se pisaban: el aviso de ir a
    // repostar se quedaba guardado y un Espacio que el panel decía «terminar» o «coger viaje» te llevaba a la Estación.

    // Lo que se apunta cuando una acción sale bien (también tras arreglar una carga bloqueada y mandarla)
    const hecho = (c, fase, r) => {
      apuntarClic(fase, c.n); // cronómetro de vuelta: cuenta igual que pulsar el botón en la carga
      if (esPendiente({ estado: fase })) store.set('faseRonda', fase);
      if (fase === 'Llegado' || fase === 'Descargado') store.set('sinRecursos', {});
      if (r.nuevo) c.estado = r.nuevo;
      if (c.estado === 'Cargando' || c.estado === 'Descargando') c.listoEn = Date.now() + segAccion() * 1000;
      if (c.estado === 'Conduciendo') c.listoEn = Date.now() + segConducir(c) * 1000;
      if (fase === 'Descargado') {
        // Camión libre: hueco para coger viaje y, si su camionero está cansado, a dormir ya (antes de que bloquee)
        store.set('flota.cache', null);
        if (CFG.dormirBajoPct) camionerosCansados(true).then((l) => {
          const aqui = l.filter((x) => normCiudad(x.loc) === normCiudad(c.destino) && !cansados.some((y) => y.e === x.e));
          if (aqui.length) { cansados.push(...aqui); if (!ocupado) pintarDormir(); }
        }).catch(() => {});
      }
      marcar(c, r.txt, '#dcfce7');
      guardarRonda(cargas);
      if (c.estado !== 'Aceptado') actual = c.n; // tras asignar, la misma carga sigue (falta cargarla)
    };
    // El token de las acciones se reutiliza; si es de una sesión anterior, llamarJuego lo renueva al primer
    // «¡Solicitud no válida!» (una lectura por sesión, no por acción)
    async function hacer(c) {
      const fase = c.estado;
      const tok = await tokenJuego(null);
      let extra = '';
      if (fase === 'Aceptado' && !c.asignada) {
        // Se lee la carga para saber qué falta asignar y si hay de todo disponible en el origen
        const doc = await cargarDoc(`index.php?a=freight&n=${c.n}`);
        const token = await tokenJuego(doc);
        const falta = [], sinStock = [];
        ASIGNACIONES.forEach((a) => {
          const b = [...doc.querySelectorAll('button[onclick]')].find((x) => a.re.test(x.getAttribute('onclick')));
          if (!b) return; // ya asignado
          if (/(^|\D)0\s+Disponible/.test(tarjetaDe(b, a.nombre).textContent)) sinStock.push(a.nombre);
          else falta.push(a.nombre);
        });
        // Si los camioneros que faltan están durmiendo, se espera a que despierten (no se salta 5 min)
        if (sinStock.includes('Empleados') && despiertanEn() > 0) {
          return { ok: false, frenada: true, txt: `camioneros durmiendo: despiertan en ~${despiertanEn()} s` };
        }
        if (sinStock.length) {
          store.set('sinRecursos', { ...sinRecursos(), [c.n]: { t: Date.now(), falta: sinStock.join(' + ') } });
          return { ok: false, txt: `sin ${sinStock.join(' ni ').toLowerCase()} libre`, saltar: true };
        }
        for (const nombre of falta) {
          const html = await llamarJuego(ASIGNAR_PHP[nombre], { n: c.n, token });
          apuntarRespuesta(ASIGNAR_PHP[nombre], html);
          if (respuestaMala(html)) return textoRespuesta(html) ? { ok: false, txt: `${nombre}: ${textoRespuesta(html)}` } : { ok: false, frenada: true, txt: 'frenada por el juego (demasiadas seguidas): vuelve al final de la pasada' };
        }
        c.asignada = true;
        // Combustible: si el camión ya estaba asignado se sabe ahora; si no, se mira al ir a conducir
        // (así asignar y cargar no espera una lectura más)
        const comb = falta.includes('Camión') ? null : combustibleDeCarga(doc);
        apuntarCombustible(c.n, comb);
        if (!falta.includes('Camión')) apuntarCamion(c.n, camionDeCarga(doc).t); // misma lectura, sin coste
        extra = comb && comb.lleva < comb.gasto ? ' · ⛽ no llega: reposta antes de conducir' : '';
      }
      // Antes de conducir: el camión tiene que llevar combustible para todo el viaje. Si se queda tirado hay que
      // repostar en carretera (a 2 €/L). Se usa lo apuntado al asignar; si no llega o no se sabe, se relee la carga.
      if (fase === 'Cargado') {
        // Se lee la carga (una lectura): combustible al momento y qué camión lleva (para repostarlo al terminar)
        let comb = store.get('combustibleCarga', {})[c.n];
        let cam = { t: store.get('camionCarga', {})[c.n]?.t || null };
        if (!comb || comb.lleva < comb.gasto) {
          const doc = await cargarDoc(`index.php?a=freight&n=${c.n}`);
          await tokenJuego(doc);
          comb = combustibleDeCarga(doc);
          apuntarCombustible(c.n, comb);
          const leido = camionDeCarga(doc);
          if (leido.t) { cam = leido; apuntarCamion(c.n, cam.t); }
        }
        if (comb && comb.lleva < comb.gasto) {
          // Se reposta aquí mismo (combustible de la corporación) en esta pulsación; sale cuando acabe
          if (cam.t) {
            cartel(`⛽ No le llega el combustible a #${c.numero}: repostando…`, COLOR_EXTRA.comb, 0);
            const rr = await repostarCamion(cam.t);
            cartel(rr.ok ? `⛽ #${c.numero} repostando ✓ · sale en cuanto acabe` : `✗ No pude repostar #${c.numero}: ${rr.txt || '?'}`, rr.ok ? COLOR_EXTRA.ok : COLOR_EXTRA.mal, rr.ok ? 2500 : 4000);
            if (rr.ok) return { ok: false, frenada: true, txt: `⛽ no llegaba (${fmt(comb.lleva)}/${fmt(comb.gasto)} L): repostando · sale en un momento` };
            return { ok: false, txt: `⛽ no llega y no pude repostar: ${rr.txt || '?'}`, sinCombustible: true };
          }
          return { ok: false, txt: `⛽ no llega: lleva ${fmt(comb.lleva)} L y el viaje gasta ${fmt(comb.gasto)} L · reposta y recarga`, sinCombustible: true };
        }
      }
      const php = fase === 'Aceptado' ? 'freight_loading' : ACCION_LISTA[fase]?.php;
      if (!php) return { ok: false, txt: 'no sé qué hacer en este estado' };
      // Al llegar, antes de descargar: se reposta ya el camión si va bajo, para que vaya llenando mientras descarga
      // y esté listo cuanto antes. La ficha de una carga llegada no enseña ni el camión ni el depósito: se usa lo
      // apuntado al mandarla a conducir (lo que llevaba menos lo que gasta el viaje). Si no se sabe, se reposta igual.
      if (fase === 'Llegado' && CFG.repostarAlTerminar) {
        const reg = store.get('camionCarga', {})[c.n];
        const comb = store.get('combustibleCarga', {})[c.n];
        const queda = comb ? comb.lleva - comb.gasto : NaN;
        const bajo = !comb || !isFinite(queda) || queda < comb.cabe * CFG.repostarBajoPct / 100;
        if (!reg?.t) extra = ' · ⛽ no sé qué camión era: no repostado';
        else if (bajo && !reg.repostado) {
          const rr = await repostarCamion(reg.t);
          const cuanto = comb && isFinite(queda) ? ` (le quedan ~${fmt(Math.max(0, queda))}/${fmt(comb.cabe)} L)` : '';
          extra = rr.ok ? ` · ⛽ repostando${cuanto}` : ` · ⛽ no pude repostar: ${rr.txt || '?'}`;
          if (rr.ok) { const tc = store.get('camionCarga', {}); if (tc[c.n]) { tc[c.n].repostado = true; store.set('camionCarga', tc); } }
          cartel(rr.ok ? `⛽ #${c.numero} repostando${cuanto} · descargando…` : `✗ #${c.numero}: no pude repostar: ${rr.txt || '?'}`, rr.ok ? COLOR_EXTRA.comb : COLOR_EXTRA.mal, rr.ok ? 1500 : 4000);
        }
      }
      // Al llegar, antes de descargar: neumáticos. Si se miraron hace poco y estaban bien, ni se leen; si no, una
      // lectura de su página y, si van bajos o no son de la temporada, se cambian ya (comprando si hace falta)
      if (fase === 'Llegado' && CFG.neumAlDescargar) {
        const t = store.get('camionCarga', {})[c.n]?.t;
        const toca = tipoTxt(tipoNeumaticoQueToca());
        const v = t && neumaticosT()[t];
        const fresco = v && Date.now() - v.t < 2 * 3600000 && v.tipo === toca && v.pct >= Math.max(50, CFG.neumCambiarPct + 20);
        if (t && !fresco) {
          try {
            const lista = leerNeumaticosCamion(await cargarDoc(`index.php?a=garage_truck_wtires&t=${t}`));
            const lleva = lista.find((x) => x.actual);
            if (lleva) store.set('neumaticosT', { ...neumaticosT(), [t]: { tipo: lleva.tipo, pct: lleva.pct, t: Date.now() } });
            if (lleva && (lleva.tipo !== toca || lleva.pct < CFG.neumCambiarPct)) {
              const rn = await neumaticosCamion(t, { lista });
              extra += rn.ok ? ` · 🛞 ${rn.txt} (llevaba ${lleva.tipo.toLowerCase()} al ${lleva.pct} %)` : ` · 🛞 no pude cambiarlos: ${rn.txt}`;
              cartel(rn.ok ? `🛞 #${c.numero}: neumáticos cambiados al llegar ✓` : `✗ #${c.numero}: no pude cambiar los neumáticos: ${rn.txt}`, rn.ok ? COLOR_EXTRA.neum : COLOR_EXTRA.mal, rn.ok ? 1500 : 4000);
            }
          } catch (e) { console.error('[LTH]', e); }
        }
      }
      if (!tok) await tokenJuego(await cargarDoc(`index.php?a=freight&n=${c.n}`));
      const html = await llamarJuego(php, { f: c.n, token: store.get('tokenJuego', '') });
      apuntarRespuesta(php, html);
      // Si el juego no deja descargar mientras reposta, se espera un poco y se sigue con las demás
      if (fase === 'Llegado' && respuestaMala(html) && /repost|combustib|ocupad/i.test(textoRespuesta(html) || '')) {
        return { ok: false, frenada: true, txt: `${textoRespuesta(html)} · se descarga en cuanto acabe de repostar` };
      }
      // Al terminar ya no hace falta recordar el camión de la carga
      if (fase === 'Descargado' && !respuestaMala(html)) {
        const tc = store.get('camionCarga', {}); delete tc[c.n]; store.set('camionCarga', tc);
        const cc = store.get('combustibleCarga', {}); delete cc[c.n]; store.set('combustibleCarga', cc);
      }
      // Neumáticos gastados: no puede salir. Se apunta el camión para cambiárselos (en Garaje o desde aquí)
      if (respuestaMala(html) && /neum/i.test(textoRespuesta(html))) {
        try {
          const doc = await cargarDoc(`index.php?a=freight&n=${c.n}`);
          const tid = ((doc.documentElement.innerHTML.match(/garage_truck&(?:amp;)?t=(\d+)/) || [])[1]);
          const nombre = (doc.body.textContent.match(/Camión: Camión ([\d.]+)/) || [])[1] || tid;
          const pct = num((doc.body.textContent.replace(/\s+/g, ' ').match(/Neumáticos: ([\d.]+) ?%/) || [])[1]);
          if (tid) {
            const scan = store.get('neumScan', null) || { gastados: [], aparcados: 0 };
            const gastados = [...scan.gastados.filter((g) => g.t !== tid), { t: tid, nombre, loc: c.origen, tipo: '?', pct }];
            store.set('neumScan', { ...scan, t: Date.now(), gastados });
            bloq.neumaticos.set(tid, { nombre, loc: c.origen, tipo: '?', pct });
            if (!porArreglar.some((x) => x.tipo === 'neum' && x.c.n === c.n)) porArreglar.push({ tipo: 'neum', c, t: tid });
          }
        } catch (e) { console.error('[LTH]', e); }
        return { ok: false, txt: `🛞 ${textoRespuesta(html)}`, neum: true };
      }
      // Camionero durmiendo o sin descanso: la carga sigue en la cola (vuelve cuando despierte)
      if (respuestaMala(html) && /dorm|descans|cansad|sueño|energ/i.test(textoRespuesta(html))) {
        try {
          const cam = camionDeCarga(await cargarDoc(`index.php?a=freight&n=${c.n}`));
          if (cam.e && !dormidos()[cam.e] && !porArreglar.some((x) => x.tipo === 'dormir' && x.e === cam.e)) porArreglar.push({ tipo: 'dormir', c, e: cam.e, energia: cam.energia });
        } catch (e) { /* sin camionero */ }
        return { ok: false, frenada: true, descanso: true, txt: `${textoRespuesta(html)}${despiertanEn() ? ` · despiertan en ~${despiertanEn()} s` : ' · Z: mandar a dormir a los cansados'}` };
      }
      if (respuestaMala(html)) return textoRespuesta(html) ? { ok: false, txt: (c.asignada && fase === 'Aceptado' ? 'asignada, pero al cargar: ' : '') + textoRespuesta(html) } : { ok: false, frenada: true, txt: 'frenada por el juego (demasiadas seguidas): vuelve al final de la pasada' };
      return { ok: true, txt: `${fase === 'Aceptado' ? 'cargando' : ACCION_LISTA[fase].despues.toLowerCase()} ✓${extra}`, nuevo: fase === 'Aceptado' ? 'Cargando' : ACCION_LISTA[fase].despues };
    }
    async function espacio() {
      if (ocupado) return;
      if (cansados.length) {
        ocupado = true;
        const x = cansados.shift();
        cartel(`😴 Mandando a dormir a Camionero ${x.id} (${x.energia} %)…`, COLOR_EXTRA.dormir, 0);
        try {
          const r = await dormirEmpleado(x.e, x.energia);
          if (!r.ok) { info.innerHTML = `<span class="lth-mal">No se pudo dormir a ${x.id}: ${r.txt || 'el juego lo ha frenado'}</span>`; cartel(`✗ No se pudo dormir a ${x.id}: ${r.txt || 'frenado'}`, COLOR_EXTRA.mal, 4000); }
          else cartel(`😴 Camionero ${x.id} durmiendo ✓ · ~${segDormir(x.energia)} s${cansados.length ? ` · quedan ${cansados.length}` : ''}`, COLOR_EXTRA.ok);
        } catch (e) { console.error('[LTH]', e); }
        ocupado = false;
        if (cansados.length) pintarDormir();
        else { info.innerHTML = `😴 Todos a dormir ✓ · despiertan en ~${despiertanEn()} s<br><span class="lth-dim">Mientras, sigue con Espacio (las aceptadas esperan a que despierten)</span>`; setTimeout(() => { sig = elegir(); }, 2500); }
        return;
      }
      if (sig?.arreglo) {
        const a = porArreglar.shift();
        ocupado = true;
        marcar(a.c, '…', '#e5e7eb');
        const nombreA = { comb: '⛽ Repostando', neum: '🛞 Neumáticos (se compran si no hay)', dormir: '😴 Mandando a dormir al camionero' }[a.tipo];
        cartel(`${nombreA} · #${a.c.numero} (${a.c.origen})…`, COLOR_EXTRA[a.tipo], 0);
        try {
          let r;
          if (a.tipo === 'comb') r = await repostarCamion(a.t);
          else if (a.tipo === 'neum') {
            // Si a este camión ya se le montó un juego y sigue sin poder salir, se compra uno nuevo
            r = await neumaticosCamion(a.t, { nuevo: neumMontados.has(a.t) });
            if (r.ok) neumMontados.add(a.t);
          }
          else r = await dormirEmpleado(a.e, a.energia);
          if (r.ok) {
            saltadasAqui.delete(a.c.n);
            bloq.combustible.delete(a.c.n); bloq.neumaticos.delete(a.t); bloq.descanso.delete(a.c.n); pintarBloqueos();
            // Si quedan arreglos repetidos de esta misma carga, fuera
            for (let i = porArreglar.length - 1; i >= 0; i--) if (porArreglar[i].c.n === a.c.n && porArreglar[i].tipo === a.tipo) porArreglar.splice(i, 1);
            if (a.tipo === 'neum' && a.c.estado === 'Cargado') {
              // Neumáticos puestos: se manda a conducir en la misma pulsación (en verde solo cuando ya ha salido)
              cartel(`🛞 #${a.c.numero}: neumáticos puestos ✓ · mandando a conducir…`, COLOR_EXTRA.neum, 0);
              const r2 = await hacer(a.c);
              if (r2.ok) {
                hecho(a.c, 'Cargado', { ...r2, txt: `🛞 neumáticos cambiados · ${r2.txt}` });
                cartel(`🛞 #${a.c.numero}: neumáticos cambiados y conduciendo ✓`, COLOR_EXTRA.ok);
              } else {
                marcar(a.c, `🛞 neumáticos puestos, pero no sale: ${r2.txt}`, '#fed7aa');
                aplazadas[a.c.n] = Date.now() + 8000;
                cartel(`🛞 #${a.c.numero}: neumáticos puestos, pero no sale: ${r2.txt}`, COLOR_EXTRA.mal, 4000);
              }
            } else {
              // Repostando o durmiendo: aún no ha salido, así que en azul (pendiente), no en verde
              marcar(a.c, a.tipo === 'comb' ? '⛽ repostando: sale en cuanto acabe' : a.tipo === 'neum' ? `🛞 ${r.txt}: pendiente de salir` : `😴 durmiendo (~${segDormir(a.energia)} s): luego sale`, '#dbeafe');
              aplazadas[a.c.n] = Date.now() + (a.tipo === 'comb' ? 25 : a.tipo === 'neum' ? 1 : segDormir(a.energia) + 2) * 1000;
              cartel(`${nombreA} · #${a.c.numero} ✓${a.tipo === 'dormir' ? ` (despierta en ~${segDormir(a.energia)} s)` : a.tipo === 'comb' ? ' (sale en cuanto acabe)' : ''}`, COLOR_EXTRA.ok);
            }
          } else if (r.sinStock) {
            marcar(a.c, `🛞 ${r.txt}: botón «Cambiarlos» abajo para comprar`, '#fed7aa');
            cartel(`🛞 ${r.txt}`, COLOR_EXTRA.mal, 4000);
          } else { marcar(a.c, `✗ ${r.txt || 'no se pudo'}`, '#fee2e2'); cartel(`✗ ${nombreA}: ${r.txt || 'no se pudo'}`, COLOR_EXTRA.mal, 4000); }
        } catch (e) { console.error('[LTH]', e); }
        ocupado = false;
        sig = elegir();
        return;
      }
      if (sig?.coger) {
        if (!sig.viaje) return; // aún buscando
        const { coger: ciudad, viaje: v } = sig;
        if (pausadoCoger()) { cupos = {}; sig = elegir(); return; }
        ocupado = true;
        cartel(`🚚 Comprobando hueco en ${ciudad}…`, COLOR_EXTRA.coger, 0);
        try {
          // Si la lectura completa tiene más de 2 min, se rehace antes de aceptar (los camiones se mueven rápido)
          if (Date.now() - cuposLeidos > 2 * 60 * 1000) {
            cartel(`🚚 Releyendo la flota antes de coger en ${ciudad}…`, COLOR_EXTRA.coger, 0);
            await leerCupos();
          }
          const h = await huecoAhora(ciudad, v.tipo);
          if (h.n <= 0) {
            // Sin hueco para este tipo: se quita ese tipo; si la ciudad tiene otro con hueco, sigue
            if (cuposTipo[ciudad]) delete cuposTipo[ciudad][v.tipo];
            if (!Object.keys(cuposTipo[ciudad] || {}).length) delete cupos[ciudad];
            info.innerHTML = `<span class="lth-dim">No cojo en ${ciudad}: ${h.txt}</span>`;
            cartel(`✋ No cojo viaje en ${ciudad}: ${h.txt}`, COLOR_EXTRA.mal, 3000);
            ocupado = false;
            sig = elegir();
            return;
          }
          cupos[ciudad] = Math.min(cupos[ciudad] || h.n, h.n + Object.entries(cuposTipo[ciudad] || {}).filter(([k]) => k !== v.tipo).reduce((a, [, n]) => a + n, 0));
          cartel(`🚚 Cogiendo viaje ${v.salida} → ${v.destino}…`, COLOR_EXTRA.coger, 0);
          const r = await aceptarViaje(v.id);
          if (r.ok) {
            aceptadosAqui++;
            const yo = cogidosDesdeLectura[ciudad] || (cogidosDesdeLectura[ciudad] = { total: 0, porTipo: {} });
            yo.total++;
            yo.porTipo[v.tipo] = (yo.porTipo[v.tipo] || 0) + 1;
            cupos[ciudad] = (cupos[ciudad] || 1) - 1;
            if (cuposTipo[ciudad]?.[v.tipo] > 0 && --cuposTipo[ciudad][v.tipo] <= 0) delete cuposTipo[ciudad][v.tipo];
            if (cupos[ciudad] <= 0 || !Object.keys(cuposTipo[ciudad] || {}).length) delete cupos[ciudad];
            if (--presupuesto <= 0) cupos = {};
            store.set('faseRonda', 'Aceptado');
            info.innerHTML = `✅ Aceptado ${v.salida} → ${v.destino} (${aceptadosAqui} en esta tanda)`;
            cartel(`🚚 Viaje cogido: ${v.salida} → ${v.destino} ✓ · ${aceptadosAqui} en esta tanda`, COLOR_EXTRA.ok);
            // El tramo de una ruta con camiones contados
            const p = store.get('planCasa', null);
            if (p?.camiones && p.tramos.some((t) => tramoClave(t) === tramoClave(v))) { const k = tramoClave(v); p.aceptados = { ...(p.aceptados || {}), [k]: (p.aceptados?.[k] || 0) + 1 }; store.set('planCasa', p); }
          } else { info.innerHTML = `<span class="lth-mal">No se pudo coger: ${r.txt || '?'}</span>`; cartel(`✗ No se pudo coger el viaje: ${r.txt || '?'}`, COLOR_EXTRA.mal, 4000); delete cupos[ciudad]; }
        } catch (e) { console.error('[LTH]', e); delete cupos[ciudad]; }
        ocupado = false;
        // Sin más hueco: se recarga para ver las nuevas aceptadas en la lista
        if (!Object.keys(cupos).length && aceptadosAqui) { setTimeout(() => location.reload(), 800); return; }
        sig = elegir();
        return;
      }
      if (sig?.reintentar) { Object.keys(aplazadas).forEach((k) => delete aplazadas[k]); sig = elegir(); return; }
      if (!sig && hayBloqueos()) { arreglar(); return; } // nada más que hacer: a arreglar lo que bloquea
      if (sig?.esperando && CFG.vueltaEscalonada) { ocupado = true; await refrescar(); ocupado = false; sig = elegir(); return; }
      if (!sig || sig.esperando) { location.reload(); return; } // fin de la lista o esperando: recargar
      const c = sig.c;
      ocupado = true;
      marcar(c, '…', '#e5e7eb');
      try {
        const fase = c.estado;
        const r = await hacer(c);
        if (r.ok) hecho(c, fase, r);
        else {
          marcar(c, `${r.frenada ? '⏸' : '✗'} ${r.txt}`, r.sinCombustible || r.neum ? '#fed7aa' : r.frenada ? '#fef9c3' : '#fee2e2');
          // Las frenadas no se saltan: se aplazan un rato (lo que falte para que despierten, o unos segundos)
          // y mientras se sigue con las demás cargas, en vez de reintentar la misma una y otra vez
          if (!r.frenada) saltadasAqui.add(c.n);
          else aplazadas[c.n] = Date.now() + Math.max(8, despiertanEn() + 2) * 1000;
          actual = c.n;
          if (r.sinCombustible) bloq.combustible.add(c.n);
          else if (r.descanso) bloq.descanso.add(c.n);
          else if (!r.neum && !r.frenada) bloq.otros.set(c.n, r.txt);
          pintarBloqueos();
        }
      } catch (e) {
        console.error('[LTH]', e);
        marcar(c, '✗ error de conexión: ábrela', '#fee2e2');
        saltadasAqui.add(c.n);
      }
      ocupado = false;
      sig = elegir();
      mirarCansancio();
    }
    // Buscar cansados a mano (botón o Z): luego cada Espacio duerme a uno
    const buscarCansados = async () => {
      if (ocupado) return;
      info.innerHTML = '😴 Buscando camioneros cansados…';
      try { cansados = await camionerosCansados(true); } catch (e) { cansados = []; }
      if (cansados.length) pintarDormir();
      else { info.innerHTML = `😴 Ningún camionero parado por debajo del ${CFG.dormirBajoPct} %`; setTimeout(() => { sig = elegir(); }, 2500); }
    };
    boton('😴 Dormir camioneros cansados (Z)', buscarCansados).classList.add('lth-sec');
    // Pausa de coger viajes (P): para acabar la noche sin cargas. Se recuerda entre páginas y recargas
    const bPausa = boton('', () => alternarPausa());
    bPausa.classList.add('lth-sec');
    const pintarPausa = () => {
      const p = pausadoCoger();
      bPausa.textContent = p ? '▶ Reanudar coger viajes (P)' : '⏸ Pausar coger viajes (P)';
      bPausa.style.background = p ? '#dc2626' : '';
      bPausa.style.color = p ? '#fff' : '';
      bPausa.style.display = CFG.viajesDesdeAlmacen ? '' : 'none';
    };
    const alternarPausa = async () => {
      const p = !pausadoCoger();
      store.set('cogerPausado', p);
      pintarPausa();
      if (p) {
        cupos = {}; presupuesto = 0; clearTimeout(cuposProgramado); cuposProgramado = null;
        cartel('⏸ Coger viajes en pausa: solo se terminan las cargas que ya tienes', COLOR_EXTRA.mal, 3500);
      } else {
        cartel('▶ Coger viajes reanudado: mirando huecos…', COLOR_EXTRA.coger, 2500);
        await leerCupos();
      }
      if (!ocupado) sig = elegir();
    };
    pintarPausa();
    // Vuelta a casa (C)
    const bCasa = boton('', () => alternarCasa());
    bCasa.classList.add('lth-sec');
    const pintarBotonCasa = () => {
      const on = modoCasa();
      bCasa.textContent = on ? '🏠 Quitar vuelta a casa (C)' : `🏠 Vuelta a casa: todos a ${CFG.ciudadSede} (C)`;
      bCasa.style.background = on ? '#0ea5e9' : '';
      bCasa.style.color = on ? '#fff' : '';
      bCasa.style.display = CFG.viajesDesdeAlmacen ? '' : 'none';
    };
    const alternarCasa = async () => {
      store.set('modoCasa', !modoCasa());
      pintarBotonCasa();
      cartel(modoCasa() ? `🏠 Vuelta a casa: cada camión libre irá acercándose a ${CFG.ciudadSede}` : '🏠 Vuelta a casa quitada: vuelve el mejor viaje por minuto', COLOR_EXTRA.coger, 3000);
      if (modoCasa()) distanciasACasa().catch(() => {});
      await leerCupos();
      if (!ocupado) sig = elegir();
    };
    pintarBotonCasa();
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') espacio();
      else if (k === 'o' && sig?.c) location.href = `index.php?a=freight&n=${sig.c.n}`;
      else if (k === 'r') location.reload();
      else if (k === 's' && sig?.arreglo) { porArreglar.shift(); sig = elegir(); }
      else if (k === 's' && sig?.coger) { delete cupos[sig.coger]; sig = elegir(); }
      else if (k === 's' && cansados.length) { cansados = []; sig = elegir(); }
      else if (k === 'z') buscarCansados();
      else if (k === 'p' && CFG.viajesDesdeAlmacen) alternarPausa();
      else if (k === 'c' && CFG.viajesDesdeAlmacen) alternarCasa(); // C de «casa» (la H pliega el panel)
      else if (k === 's' && sig?.c && !sig.esperando) { saltadasAqui.add(sig.c.n); marcar(sig.c, 'saltada', ''); actual = sig.c.n; sig = elegir(); }
      else return;
      e.preventDefault();
    });
  }

  function mejorarAlmacen() {
    const cargas = leerCargas(document);
    guardarRonda(cargas);
    apuntarLlegadas(cargas);
    const cuenta = {};
    cargas.forEach((c) => {
      cuenta[c.estado] = (cuenta[c.estado] || 0) + 1;
      if (esPendiente(c)) c.fila.style.background = c.estado === 'Llegado' ? '#fef3c7' : '#dbeafe';
    });
    const pendientes = cargas.filter(esPendiente);
    nota(Object.entries(cuenta).map(([k, v]) => (esPendiente({ estado: k })
      ? `<b>${k}: ${v}</b> <span class="lth-dim">← te esperan</span>` : `<span class="lth-dim">${k}: ${v}</span>`)).join('<br>'));
    if (CFG.modoLista) vueltaDesdeLista(cargas);
    else if (pendientes.length) {
      const primera = elegirSiguiente(cargas, null, faseRonda()) || pendientes[0];
      // Espacio en el Almacén abre la primera carga que te espera (o, si vas a descargar y hay camiones
      // por repostar, primero la Estación de servicio)
      let ir = `index.php?a=freight&n=${primera.n}`;
      const b = boton(`Abrir #${primera.numero} ${primera.estado} (${pendientes.length} pendientes) · Espacio`, () => { location.href = ir; });
      repostarAntes(primera, null).then((r) => {
        if (!r) return;
        ir = r.url;
        store.set('repostarParaDescargar', Date.now());
        b.textContent = `${r.txt} · Espacio`;
      });
      document.addEventListener('keydown', (e) => {
        if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
        e.preventDefault();
        location.href = ir;
      });
    }
    // Cargas saltadas por falta de camión, remolque o empleado, y por qué
    const saltadas = sinRecursos();
    const ids = Object.keys(saltadas).filter((n) => cargas.some((c) => c.n === n));
    if (ids.length) {
      const motivos = {};
      ids.forEach((n) => { motivos[saltadas[n].falta] = (motivos[saltadas[n].falta] || 0) + 1; });
      const min = Math.ceil(Math.max(...ids.map((n) => 5 - (Date.now() - saltadas[n].t) / 60000)));
      nota(`<span class="lth-mal">⏸ ${ids.length} carga(s) saltada(s)</span> · falta ` +
        Object.entries(motivos).map(([k, v]) => `${k} ×${v}`).join(', ') + ` · vuelven en ≤${min} min`);
      boton('Reintentar las saltadas ya', () => { store.set('sinRecursos', {}); location.reload(); });
    }
    netoPrevisto(cargas);
  }

  // Neto previsto de las cargas en curso (sin las que facturan o terminan: ya cobradas).
  // El pago se lee de UNA ficha por ruta (destino + km) y se aplica a todas las cargas iguales; queda guardado.
  async function netoPrevisto(cargas) {
    const enCurso = cargas.map((c) => (c.destino && isFinite(c.km) ? { ...c, ruta: `${c.origen}|${c.destino}|${c.km}` } : null)).filter((c) => c && !/Factur|Termin|Finaliz|Complet|Cobr/i.test(c.estado));
    if (!enCurso.length) return;
    const pagos = store.get('pagosRuta', {});
    const caja = nota('Neto previsto: calculando…');
    const costeKm = CFG.combustibleEurL / CFG.kmPorLitro + mantKm() + CFG.camioneroEurKm;
    const pintar = (faltan) => {
      let bruto = 0, neto = 0, cuentan = 0;
      enCurso.forEach((c) => {
        const p = pagos[c.ruta];
        if (p == null) return;
        cuentan++; bruto += p; neto += p - c.km * costeKm - CFG.fijoPorViaje;
      });
      if (!faltan && cuentan) store.set('ultimoCiclo', { neto, cargas: cuentan, t: Date.now() });
      caja.innerHTML = `Neto previsto (${cuentan} cargas en curso)<br><span class="lth-cifra">${fmt(neto)} €</span>` +
        `<br><span class="lth-dim">bruto ${fmt(bruto)} € · gastos ${fmt(bruto - neto)} €</span>`
        + (faltan ? `<br><span class="lth-dim">leyendo ${faltan} ruta(s)…</span>` : '');
    };
    const rutas = [...new Set(enCurso.map((c) => c.ruta))].filter((r) => pagos[r] == null);
    pintar(rutas.length);
    for (const r of rutas) {
      const c = enCurso.find((x) => x.ruta === r);
      try {
        const d = await cargarDocFondo(`index.php?a=freight&n=${c.n}`); // cede el paso a tus acciones
        const m = d.body.textContent.replace(/\s+/g, ' ').match(/Beneficio bruto € ?([\d.]+)/);
        if (m) pagos[r] = num(m[1]);
        else fallo('el pago de las cargas (Beneficio bruto)');
      } catch (e) { /* se reintenta en la próxima visita */ }
      store.set('pagosRuta', pagos);
      pintar(rutas.length - rutas.indexOf(r) - 1);
      await esperarMs(800);
    }
    // Guarda solo las rutas recientes para que no crezca sin límite
    const claves = Object.keys(pagos);
    if (claves.length > 200) { claves.slice(0, claves.length - 200).forEach((k) => delete pagos[k]); store.set('pagosRuta', pagos); }
  }

  // ##################### 5. CARGA: atajos en la página de cada carga #####################

  // ===== 5.1 Carga: atajos de teclado =====
  // 1 Empleados · 2 Camión · 3 Remolque (el orden en pantalla) · A Asignar todo (premium)
  // D acción principal (Carga, Conducir, Descargar, Para terminar…) · N siguiente carga pendiente
  // Espacio = el siguiente paso que falte: 1 → 2 → 3 → D → N (con premium: Asignar todo → D → N). Cada pulsación hace UNA cosa.
  const visibles = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent && !b.disabled);
  const botonOnclick = (re) => visibles('button[onclick]').find((b) => re.test(b.getAttribute('onclick')));
  function botonPorTexto(re) {
    return visibles('button, a.btn').find((b) => re.test(b.textContent.trim()));
  }
  function botonAccionPrincipal() {
    return botonOnclick(/^freight(start\w+|continue)\d*\(\)/);
  }
  // Tarjeta (Empleados, Camión, Remolque) de un botón: sube hasta su título y sigue
  // mientras el padre no contenga el título de otra tarjeta
  const TITULOS = ['Detalles de la carga', 'Empleados', 'Camión', 'Remolque'];
  function tarjetaDe(btn, titulo) {
    let c = btn.parentElement;
    while (c && c.parentElement && !c.textContent.includes(titulo)) c = c.parentElement;
    const otros = TITULOS.filter((t) => t !== titulo);
    while (c && c.parentElement && !otros.some((t) => c.parentElement.textContent.includes(t))) c = c.parentElement;
    return c || btn;
  }
  const ASIGNACIONES = [
    { tecla: '1', nombre: 'Empleados', re: /^freightautowhemployee\d*\(\)/ },
    { tecla: '2', nombre: 'Camión', re: /^freightautotruck\d*\(\)/ },
    { tecla: '3', nombre: 'Remolque', re: /^freightautotrailer\d*\(\)/ },
  ];
  const hechos = new Set(); // asignaciones pulsadas en esta página, por si la página no se refresca sola

  function pendienteAsignar(a) {
    const b = botonOnclick(a.re);
    if (!b || hechos.has(a.tecla)) return null;
    return /\d+\s+Disponible/.test(tarjetaDe(b, a.nombre).textContent) ? b : null;
  }
  // Pide al navegador que vaya cargando la página siguiente por detrás: al llegar a ella aparece casi al instante
  function precargar(url) {
    if (!url || document.querySelector(`[data-lth-precarga="${url}"]`)) return;
    try {
      if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
        const sc = document.createElement('script');
        sc.type = 'speculationrules';
        sc.dataset.lthPrecarga = url;
        sc.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: [url], eagerness: 'immediate' }] });
        document.head.appendChild(sc);
      } else {
        const l = document.createElement('link');
        l.rel = 'prefetch'; l.href = url; l.dataset.lthPrecarga = url;
        document.head.appendChild(l);
      }
    } catch (e) { /* sin precarga */ }
  }
  function refrescarTrasAjax() {
    // Cuando el juego termina la petición, recarga la página para ver el estado nuevo
    if (W.jQuery) W.jQuery(W.document).one('ajaxComplete', () => setTimeout(() => location.reload(), 400));
  }
  // La lista del almacén se guarda al leerla (o al pasar por el Almacén) y se va tachando lo que haces:
  // pasar a la siguiente carga es instantáneo. Se relee si tiene más de 3 min o si ya no queda nada en ella.
  const sinFila = (cs) => cs.map(({ fila, ...c }) => c);
  function guardarRonda(cargas) { store.set('ronda', { t: Date.now(), cargas: sinFila(cargas) }); }
  // Al abrir una carga, su entrada en la lista guardada pasa a tener el estado real de la página
  // (si avanzó sin pasar por el script, deja de salir como pendiente en su fase antigua)
  function actualizarEnRonda(n, estado) {
    const r = store.get('ronda', null);
    if (!r || !estado) return;
    const c = r.cargas.find((x) => x.n === n);
    if (c && c.estado.replace('✓', '') !== estado) { c.estado = estado; store.set('ronda', r); }
  }
  function tacharEnRonda(n) {
    const r = store.get('ronda', null);
    if (!r) return;
    r.cargas.forEach((c) => { if (c.n === n && !c.estado.endsWith('✓')) c.estado += '✓'; });
    store.set('ronda', r);
  }
  async function siguientePendiente(actual, fase) {
    const r = store.get('ronda', null);
    if (r && Date.now() - r.t < 3 * 60 * 1000) {
      const s = elegirSiguiente(r.cargas, actual, fase);
      if (s && s.estado === fase) return s; // para cambiar de fase hace falta el estado real: se relee
    }
    const cargas = leerCargas(await cargarDoc('index.php?a=warehouse'));
    guardarRonda(cargas);
    return elegirSiguiente(cargas, actual, fase);
  }

  function mejorarCarga() {
    const actual = new URLSearchParams(location.search).get('n');
    const fase = (document.body.textContent.replace(/\s+/g, ' ').match(/Carga #\d+ (\S+)/) || [])[1] || '';
    // Cronómetro: cualquier clic (o tecla) sobre un botón de acción de la carga
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button[onclick^="freight"]');
      if (b) { apuntarClic(fase, actual); alActuar(); }
    }, true);
    const accion = botonAccionPrincipal();
    // Si esta página ya no está en una fase pendiente (p. ej. «Descargando»), sigue el bloque en el que estabas
    actualizarEnRonda(actual, fase);
    // Ficha «de paso» (descargando, cargando…): el juego la actualiza por dentro al acabar, y el script no se
    // enteraría; se vigila el estado y, cuando cambia, se recarga entera para seguir con Espacio
    const enPaso = /^(Descargando|Cargando|\d{2}:\d{2}:\d{2})$/.test(fase);
    if (enPaso) {
      nota('⏳ <b>Esperando</b> a que termine: la ficha se actualiza sola y luego sigues con <b>Espacio</b>');
      const leerEstado = () => (document.body.textContent.replace(/\s+/g, ' ').match(/Carga #\d+ (\S+)/) || [])[1] || '';
      setInterval(() => { const e = leerEstado(); if (e && e !== fase && !/^\d{2}:/.test(e)) location.reload(); }, 1000);
    }
    const faseBusca = esPendiente({ estado: fase }) ? fase : faseRonda();
    // ¿Falta camión, remolque o empleado en origen? Entonces esta carga se salta y no bloquea la ronda
    const faltaRecurso = fase === 'Aceptado' ? ASIGNACIONES.filter((a) => {
      const b = botonOnclick(a.re);
      return b && /(^|\D)0\s+Disponible/.test(tarjetaDe(b, a.nombre).textContent);
    }).map((a) => a.nombre) : [];
    const bloqueada = faltaRecurso.length > 0;
    if (bloqueada) {
      store.set('sinRecursos', { ...sinRecursos(), [actual]: { t: Date.now(), falta: faltaRecurso.join(' + ') } });
      nota(`<span class="lth-mal">⚠ No hay ${faltaRecurso.join(' ni ').toLowerCase()} libre aquí</span>: se salta 5 min (o hasta que descargues o termines otra). <b>Espacio</b>/<b>N</b> pasa a la siguiente`);
    }
    // Recuerda la fase del bloque al actuar; descargar o terminar libera recursos: las saltadas vuelven a la cola
    const alActuar = () => {
      tacharEnRonda(actual);
      if (esPendiente({ estado: fase })) store.set('faseRonda', fase);
      if (fase === 'Llegado' || fase === 'Descargado') store.set('sinRecursos', {});
    };
    // Combustible: lo que lleva el camión asignado frente a lo que gasta el viaje (antes de mandarlo a conducir)
    const textoPag = document.body.textContent.replace(/\s+/g, ' ');
    const deposito = textoPag.match(/Combustible: ([\d.]+) ?\/ ?([\d.]+) L/);
    const gasto = num((textoPag.match(/Combustible € ?[\d.,]+ ([\d.]+) L/) || [])[1]);
    const llevaL = deposito ? num(deposito[1]) : NaN;
    const sinCombustible = (fase === 'Aceptado' || fase === 'Cargado') && isFinite(llevaL) && isFinite(gasto) && llevaL < gasto;
    apuntarCombustible(actual, combustibleDeCarga(document));
    apuntarCamion(actual, camionDeCarga(document).t); // para repostarlo al terminar desde el Almacén
    let avisadoCombustible = false;
    if (isFinite(llevaL) && isFinite(gasto) && (fase === 'Aceptado' || fase === 'Cargado')) {
      nota(sinCombustible
        ? `<span class="lth-mal">⛽ No llega: lleva ${fmt(llevaL)} L y el viaje gasta ${fmt(gasto)} L</span><br>Reposta antes de conducir (Espacio otra vez = conducir igualmente)`
        : `<span class="lth-dim">⛽ ${fmt(llevaL)}/${fmt(num(deposito[2]))} L · el viaje gasta ${fmt(gasto)} L</span> <span class="lth-ok">✓</span>`);
    }
    apuntarNeumaticos(textoPag);
    const neum = num((textoPag.match(/Neumáticos: (\d+) ?%/) || [])[1]);
    if (isFinite(neum) && neum < 20) nota(`<span class="lth-mal">🛞 Neumáticos al ${neum} %</span>: cámbialos pronto`);
    const faltan = ASIGNACIONES.filter((a) => pendienteAsignar(a)).map((a) => `${a.tecla} ${a.nombre}`);
    nota(
      '<b>1</b> Empleados · <b>2</b> Camión · <b>3</b> Remolque' + (CFG.premium ? ' · <b>A</b> todo' : '') +
      '<br><b>D</b> ' + (accion ? `«${accion.textContent.trim()}»` : 'acción') + ' · <b>N</b> siguiente carga' +
      '<br><b>Espacio</b>: siguiente paso' + (faltan.length ? ` (falta: ${faltan.join(', ')})` : '')
    );
    // Ronda encadenada: sin cargas pendientes, tras cargar o mandar a conducir → Almacén (apunta las llegadas);
    // tras descargar o terminar → Estación de servicio (y de ahí a Viajes)
    const finRonda = () => (!CFG.rondaEncadenada ? { url: null, txt: 'No quedan pendientes ✓' }
      : ['Llegado', 'Descargado'].includes(faseRonda())
        ? { url: 'index.php?a=fuelstation', txt: 'Ronda hecha ✓ → Estación de servicio' }
        : { url: 'index.php?a=warehouse', txt: 'Ronda hecha ✓ → Almacén' });
    // A dónde ir después: la siguiente carga, o la Estación si toca repostar antes de descargar, o el fin de la ronda
    const destino = async (s) => {
      const r = await repostarAntes(s, faseBusca);
      if (r) return { ...r, repostar: true };
      if (s) return { url: `index.php?a=freight&n=${s.n}`, txt: s.esperando ? `Esperar a #${s.numero} (${s.estado.toLowerCase()}) →` : `Siguiente: #${s.numero} ${s.estado} →` };
      return finRonda();
    };
    const ir = (d) => { if (d.repostar) store.set('repostarParaDescargar', Date.now()); location.href = d.url; };
    const sig = boton('Siguiente pendiente →', async (b) => {
      b.textContent = 'Buscando…';
      const d = await destino(await siguientePendiente(actual, faseBusca));
      if (d.url) ir(d);
      else b.textContent = d.txt;
    });
    siguientePendiente(actual, faseBusca).then(destino).then((d) => {
      sig.textContent = d.txt;
      if (!d.repostar) precargar(d.url); // la Estación no se precarga: contaría como visitada
    });

    const asignar = (a) => {
      const b = botonOnclick(a.re);
      if (!b) return false;
      hechos.add(a.tecla);
      alActuar();
      refrescarTrasAjax();
      b.click();
      return true;
    };
    // Acción principal (cargar, conducir, descargar, terminar): cuando el juego responde, se comprueba por detrás
    // que la carga ha cambiado de estado y se pasa DIRECTAMENTE a la siguiente (sin recargar esta ficha).
    // Si no ha cambiado (error, falta algo), se recarga la ficha para que veas el aviso del juego.
    const accionPrincipal = () => {
      const b = botonAccionPrincipal();
      if (!b) return false;
      alActuar();
      // El juego responde con «reloadPage()» (vuelve a pedir esta ficha): no hace falta, vamos a la siguiente
      const recargaJuego = W.reloadPage;
      if (typeof recargaJuego === 'function') W.reloadPage = () => {};
      if (W.jQuery) W.jQuery(W.document).one('ajaxComplete', () => setTimeout(async () => {
        try {
          const d = await cargarDoc(location.href);
          const nueva = (d.body.textContent.replace(/\s+/g, ' ').match(/Carga #\d+ (\S+)/) || [])[1] || '';
          if (!nueva || nueva === fase) { location.reload(); return; }
          actualizarEnRonda(actual, nueva);
          const dest = await destino(await siguientePendiente(actual, faseBusca));
          if (dest.url) ir(dest);
          else location.reload();
        } catch (e) { location.reload(); }
      }, 300));
      else refrescarTrasAjax();
      b.click();
      return true;
    };

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      const a = ASIGNACIONES.find((x) => x.tecla === k);
      if (a) asignar(a);
      else if (k === 'a' && CFG.premium) { refrescarTrasAjax(); botonPorTexto(/^Asignar todo$/)?.click(); }
      else if (k === 'd') accionPrincipal();
      else if (k === 'n') sig.click();
      else if (e.code === 'Space') {
        if (enPaso) { e.preventDefault(); return; } // esperando a que acabe: nada que hacer todavía
        if (bloqueada) { sig.click(); e.preventDefault(); return; }
        const falta = ASIGNACIONES.find((x) => pendienteAsignar(x));
        const todo = CFG.premium && botonPorTexto(/^Asignar todo$/);
        if (falta && todo) { alActuar(); refrescarTrasAjax(); todo.click(); } // con premium, una pulsación asigna todo
        else if (falta) asignar(falta);
        else if (sinCombustible && fase === 'Cargado' && !avisadoCombustible) { avisadoCombustible = true; } // primera pulsación: solo avisa
        else if (!accionPrincipal()) sig.click();
      } else return;
      e.preventDefault();
    });
  }

  // ##################### 6. COMBUSTIBLE: estación de servicio y refinerías #####################

  // ===== 6.1 Estación de servicio: repostar de uno en uno con el teclado =====
  // C corporación · P público · T tanque propio: reposta el camión marcado (el siguiente por debajo del umbral)
  // Espacio = la fuente por defecto · S saltar este camión · N página siguiente. Cada pulsación reposta UN camión.
  const FUENTES = { c: { fn: 'refuelc', nombre: 'Corporación' }, p: { fn: 'refuel', nombre: 'Público' }, t: { fn: 'refuelft', nombre: 'Tanque' } };

  // Camiones de la Estación de servicio (de esta página o de una leída por detrás)
  const filasEstacion = (doc) => [...doc.querySelectorAll('button[onclick^="refuelc("]')].map((b) => {
      let f = b;
      while (f.parentElement && f.parentElement.querySelectorAll('button[onclick^="refuelc("]').length === 1) f = f.parentElement;
      const txt = f.textContent.replace(/\s+/g, ' ').trim();
      // La barra se dibuja con «new ProgressBar('fuel1', 0, capacidad, litros)»
      const m = txt.match(/ProgressBar\('[^']*',\s*0,\s*([\d.]+),\s*([\d.]+)\)/);
      const capacidad = m ? parseFloat(m[1]) : NaN;
      const litros = m ? parseFloat(m[2]) : NaN;
      const id = (b.getAttribute('onclick').match(/\((\d+)\)/) || [])[1];
      return { f, id, nombre: (txt.match(/^(Camión [\d.]+)/) || [])[1] || id, pct: (100 * litros) / capacidad, litros, capacidad };
    });
  // ¿Cuántos camiones hay por repostar? (primera página de la Estación, sin los ya pedidos; se guarda 1 minuto)
  async function camionesPorRepostar() {
    const c = store.get('porRepostar', null);
    if (c && Date.now() - c.t < 60 * 1000) return c;
    const doc = await cargarDoc('index.php?a=fuelstation');
    const ahora = Date.now();
    const pedidos = store.get('repostados', {});
    const n = filasEstacion(doc).filter((x) => x.pct < CFG.repostarBajoPct && !(pedidos[x.id] && ahora - pedidos[x.id] < 5 * 60 * 1000)).length;
    const mas = [...doc.querySelectorAll('.pagination a')].some((x) => x.textContent.trim() === '»');
    // Con varios países, cada pestaña dice cuántos camiones hay por repostar allí
    const enPestanas = [...doc.querySelectorAll('a[href*="a=fuelstation&f="]')].reduce((a, x) => a + (num((x.textContent.match(/(\d+)\s*$/) || [])[1]) || 0), 0);
    const r = { t: ahora, n: Math.max(n, enPestanas), mas: mas || enPestanas > n };
    store.set('porRepostar', r);
    return r;
  }
  // Antes de empezar un bloque de descargas: si hay camiones por repostar, primero a la Estación de servicio
  // (repostar tarda más que descargar; así repostan mientras haces el resto). Devuelve { url, txt } o null.
  async function repostarAntes(s, faseDesde) {
    if (!CFG.repostarAntesDeDescargar || !s || s.esperando || s.estado !== 'Llegado' || faseDesde === 'Llegado') return null;
    if (Date.now() - store.get('vueltaEstacion', 0) < 3 * 60 * 1000) return null; // acabas de pasar por la Estación
    try {
      const r = await camionesPorRepostar();
      return r.n ? { url: 'index.php?a=fuelstation', txt: `⛽ Repostar antes (${r.n}${r.mas ? '+' : ''} camiones) →` } : null;
    } catch (e) { return null; }
  }

  function mejorarEstacion() {
    // Se relee la tabla cada vez: el juego la vuelve a dibujar tras cada repostaje
    const leerFilas = () => filasEstacion(document);
    store.set('vueltaEstacion', Date.now());
    store.set('porRepostar', null);
    const paraDescargar = Date.now() - store.get('repostarParaDescargar', 0) < 15 * 60 * 1000;
    if (paraDescargar) precargar('index.php?a=warehouse');
    // Camiones pedidos en los últimos 5 minutos (el repostaje tarda ~1 min)
    const ahora = Date.now();
    const pedidos = Object.fromEntries(Object.entries(store.get('repostados', {})).filter(([, t]) => ahora - t < 5 * 60 * 1000));
    const saltados = new Set();
    const porRepostar = (filas) => filas.filter((x) => x.pct < CFG.repostarBajoPct && !pedidos[x.id] && !saltados.has(x.id));
    const info = nota('');
    let pintando = false;
    function pintar(desplazar) {
      pintando = true;
      const filas = leerFilas();
      filas.forEach((x) => {
        x.f.style.outline = '';
        x.f.style.background = pedidos[x.id] ? '#e5e7eb' : x.pct < CFG.repostarBajoPct ? '#fef3c7' : '';
      });
      const sig = porRepostar(filas)[0];
      if (sig) {
        sig.f.style.outline = '3px solid #3b82f6';
        if (desplazar) sig.f.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      const otros = pestanas().filter((x) => x.f !== paisActual() && x.n > 0);
      info.innerHTML = (otros.length ? `Países con camiones por repostar: ${pestanas().map((x) => `${x.f === paisActual() ? '<b>' : ''}${x.nombre} ${x.n}${x.f === paisActual() ? '</b>' : ''}`).join(' · ')}` +
          (!sig ? `<br><b>Espacio</b>: pasar a ${otros[0].nombre}` : '') + '<br>' : '') +
        (paraDescargar && !sig && !otros.length ? '<b>Espacio</b>: repostado ✓ → Almacén a descargar<br>' : '') + `<b>C</b> corporación · <b>P</b> público · <b>T</b> tanque<br><b>Espacio</b>: ${FUENTES[CFG.fuentePorDefecto].nombre} · <b>S</b> saltar · <b>N</b> página siguiente<br>` +
        `Por repostar en esta página (&lt; ${CFG.repostarBajoPct} %): <b>${porRepostar(filas).length}</b>` +
        (sig ? `<br>Siguiente: ${sig.nombre} (${Math.round(sig.pct)} %)`
          : `<br>Página lista ✓ (ninguno por debajo del ${CFG.repostarBajoPct} %)${filas.some((x) => isNaN(x.pct)) ? '<br>⚠ No pude leer el depósito de algún camión' : ''}`);
      setTimeout(() => { pintando = false; }, 0);
    }
    function repostar(clave) {
      const sig = porRepostar(leerFilas())[0];
      const btn = sig && FUENTES[clave] && sig.f.querySelector(`button[onclick^="${FUENTES[clave].fn}("]`);
      if (!btn || btn.disabled) return false;
      btn.click();
      pedidos[sig.id] = Date.now();
      store.set('repostados', pedidos);
      pintar(true);
      return true;
    }
    function paginaSiguiente() {
      const a = [...document.querySelectorAll('.pagination a')].find((x) => x.textContent.trim() === '»');
      if (a) { location.href = a.getAttribute('href'); return true; }
      return false;
    }
    // Con camiones en varios países, la Estación va por pestañas (una por país, con cuántos hay que repostar).
    // Acabado este país, el Espacio pasa al siguiente que tenga camiones por repostar.
    const pestanas = () => [...document.querySelectorAll('#page-content a[href*="a=fuelstation&f="]')].map((a) => ({
      a, f: (a.getAttribute('href').match(/[?&]f=(\d+)/) || [])[1], n: num((a.textContent.match(/(\d+)\s*$/) || [])[1]) || 0,
      nombre: a.textContent.replace(/\d+\s*$/, '').trim(),
    })).filter((x) => x.f);
    const paisActual = () => new URLSearchParams(location.search).get('f') || pestanas()[0]?.f;
    function paisSiguiente() {
      const ps = pestanas();
      const i = ps.findIndex((x) => x.f === paisActual());
      const resto = [...ps.slice(i + 1), ...ps.slice(0, Math.max(0, i))].filter((x) => x.n > 0);
      if (!resto.length) return false;
      location.href = resto[0].a.getAttribute('href');
      return true;
    }
    pintar(true);
    // Cuando el juego redibuja la tabla, se vuelven a poner los colores
    let espera;
    new MutationObserver(() => {
      if (pintando) return;
      clearTimeout(espera);
      espera = setTimeout(() => pintar(false), 150);
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k in FUENTES) repostar(k);
      // Sin camiones por repostar ni más páginas: si venías a repostar antes de descargar, vuelta al Almacén;
      // con la ronda encadenada, a Viajes a coger el siguiente bloque
      else if (e.code === 'Space') {
        if (repostar(CFG.fuentePorDefecto) || paginaSiguiente() || paisSiguiente()) { /* hecho */ }
        else if (paraDescargar) { store.set('repostarParaDescargar', 0); location.href = 'index.php?a=warehouse'; }
        else if (CFG.rondaEncadenada) location.href = 'index.php?a=trips';
      }
      else if (k === 's') { const sig = porRepostar(leerFilas())[0]; if (sig) { saltados.add(sig.id); pintar(true); } }
      else if (k === 'n') paginaSiguiente();
      else return;
      e.preventDefault();
    });
  }

  // ===== 6.2 Rellenar las estaciones de la corporación desde las refinerías =====
  // Refinerías (Edificios de la corporación → Refinerías de petróleo): cada fila trae dos barras,
  // crudo y combustible listo («ProgressBar('x', 0, máximo, litros, …)»). Lo que hay se transporta entero.
  const URL_REFINERIAS = 'index.php?a=concernbuildings&t=concernoilrefineries';
  const barras = (html) => [...html.matchAll(/ProgressBar\('[^']+',\s*0,\s*(\d+),\s*([\d.]+)/g)].map((m) => ({ max: +m[1], litros: Math.round(+m[2]) }));
  // Estado de todas las estaciones: litros, máximo, en camino y hueco real (2 lecturas)
  async function estadoEstaciones() {
    const est = pagina === 'concernbuildings' && /concernfuelstations/.test(location.search)
      ? document : await cargarDoc('index.php?a=concernbuildings&t=concernfuelstations');
    // La barra de cada estación ya trae lo que va de camino (de cualquier miembro de la corporación)
    const paises = leerCombustibleCorp(est);
    store.set('corpFuel', { t: Date.now(), paises });
    return paises;
  }
  const pctTxt = (v) => `${Math.round(((v.litros + v.enCamino) / v.max) * 100)} %`;
  // Pestaña Refinerías: a dónde puede ir el combustible de cada una, y Espacio = transportar la siguiente
  let colaRefinerias = [];
  let teclaRefinerias = false;
  async function mejorarRefinerias() {
    const caja = document.getElementById('lth-refcaja') || Object.assign(nota(''), { id: 'lth-refcaja' });
    caja.innerHTML = 'Refinerías: leyendo estaciones…';
    try {
      const estaciones = await estadoEstaciones();
      const tb = [...document.querySelectorAll('table')].find((t) => /Petróleo crudo/.test(t.textContent));
      if (!tb) { caja.textContent = 'No encontré la tabla de refinerías'; return; }
      const filas = [...tb.rows].slice(1).map((r) => {
        const pais = (r.cells[0]?.textContent.replace(/\s+/g, ' ').trim().match(/^(.+?)\s*\(/) || [])[1]?.trim();
        const [crudo, fuel] = barras(r.innerHTML);
        const boton = [...r.querySelectorAll('button')].find((b) => /Transportar/.test(b.textContent));
        return { r, pais, crudo, fuel, boton };
      }).filter((f) => f.pais && f.fuel);
      const conHueco = (l) => Object.entries(estaciones).filter(([, v]) => v.hueco >= l).sort((a, b) => b[1].hueco - a[1].hueco);
      const listas = [];
      filas.forEach((f) => {
        const propia = estaciones[f.pais];
        let txt, color, destino = null;
        if (f.fuel.litros < f.fuel.max) { txt = `procesando (${fmt(f.fuel.litros)} / ${fmt(f.fuel.max)} L)`; color = '#9ca3af'; }
        else if (propia && propia.hueco >= f.fuel.litros) { txt = `→ su estación (${pctTxt(propia)}, caben ${fmt(f.fuel.litros)} L)`; color = '#16a34a'; destino = f.pais; }
        else {
          const otra = conHueco(f.fuel.litros)[0];
          const falta = propia ? f.fuel.litros - Math.max(0, propia.hueco) : NaN;
          txt = `su estación no tiene hueco${isFinite(falta) ? ` (le faltan ${fmt(falta)} L libres)` : ''}`;
          color = '#9ca3af';
          if (otra) {
            txt += ` · podría ir a ${otra[0]} (+2.700 €)`;
            if (CFG.refineriaOtroPais) { color = '#ea580c'; destino = otra[0]; }
          }
        }
        let et = f.r.querySelector('.lth-ref');
        if (!et) { et = document.createElement('div'); et.className = 'lth-ref'; f.r.cells[0].appendChild(et); }
        et.style.cssText = `font-size:11px;font-weight:600;color:${color}`;
        et.textContent = txt;
        f.r.style.backgroundColor = color === '#16a34a' ? 'rgb(240, 253, 244)' : '';
        if (destino && f.boton) listas.push({ ...f, destino, gratis: destino === f.pais });
      });
      // Primero las que van a su propia estación (gratis); dentro, las estaciones más vacías antes
      listas.sort((a, b) => (b.gratis - a.gratis) || (estaciones[b.destino].hueco - estaciones[a.destino].hueco));
      const bajas = Object.entries(estaciones).filter(([, v]) => (v.litros + v.enCamino) / v.max < 0.5)
        .sort((a, b) => (a[1].litros + a[1].enCamino) / a[1].max - (b[1].litros + b[1].enCamino) / b[1].max);
      caja.innerHTML = `<b>${listas.length}</b> refinería(s) con combustible para llevar` +
        (listas.filter((x) => x.gratis).length ? ` · <span class="lth-ok">${listas.filter((x) => x.gratis).length} a su propia estación</span>` : '') +
        (bajas.length ? `<br><span class="lth-dim">Estaciones por debajo del 50 %: ${bajas.slice(0, 6).map(([p, v]) => `${p} ${pctTxt(v)}`).join(', ')}${bajas.length > 6 ? '…' : ''}</span>` : '') +
        (listas.length ? '<br><b>Espacio</b>: transportar la siguiente (verde primero)' : '');
      store.set('refinerias.cola', listas.map((x) => ({ pais: x.pais, destino: x.destino })));
      store.set('refinerias.litros', Object.fromEntries(filas.map((f) => [f.pais, f.fuel.max])));
      colaRefinerias = listas;
      if (!teclaRefinerias) {
        teclaRefinerias = true;
        document.addEventListener('keydown', (e) => {
          if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
          if (!document.querySelector('.lth-ref')) return; // ya no se está viendo la pestaña Refinerías
          const sig = colaRefinerias[0];
          if (!sig) return;
          e.preventDefault();
          store.set('refinerias.destino', { origen: sig.pais, destino: sig.destino, t: Date.now() });
          sig.boton.click();
        });
      }
    } catch (e) { caja.textContent = 'No pude leer las estaciones (mira la consola)'; console.error('[LTH]', e); }
  }
  // Pestaña Estaciones de servicio: hueco libre de cada una, contando lo que va de camino
  async function mejorarEstacionesCorp() {
    const caja = document.getElementById('lth-estcaja') || Object.assign(nota(''), { id: 'lth-estcaja' });
    caja.innerHTML = 'Estaciones: leyendo…';
    try {
      const estaciones = await estadoEstaciones();
      const tb = [...document.querySelectorAll('table')].find((t) => /Combustible \(L\)/.test(t.textContent));
      [...(tb?.rows || [])].slice(1).forEach((r) => {
        const v = estaciones[r.cells[0]?.textContent.trim()];
        if (!v) return;
        let et = r.querySelector('.lth-est');
        if (!et) { et = document.createElement('div'); et.className = 'lth-est'; r.cells[0].appendChild(et); }
        const p = (v.litros + v.enCamino) / v.max;
        et.style.cssText = `font-size:11px;font-weight:600;color:${p < 0.25 ? '#dc2626' : p < 0.5 ? '#ea580c' : '#6b7280'}`;
        et.textContent = `${pctTxt(v)} · libre ${fmt(Math.max(0, v.hueco))} L` + (v.enCamino ? ` · ${fmt(v.enCamino)} L en camino` : '') +
          (() => {
            const carga = store.get('refinerias.litros', {})[r.cells[0]?.textContent.trim()];
            if (!carga) return '';
            return v.hueco >= carga ? ` · le cabe la carga de su refinería (${fmt(carga)} L)` : ` · no le cabe su refinería (${fmt(carga)} L)`;
          })();
      });
      const bajas = Object.values(estaciones).filter((v) => (v.litros + v.enCamino) / v.max < 0.5).length;
      caja.innerHTML = `${bajas} estación(es) por debajo del 50 %` + '<br><span class="lth-dim">Las refinerías listas para llevarlas, en la pestaña Refinerías (Espacio)</span>';
      if (!document.getElementById('lth-irref')) boton('Ir a Refinerías', () => { location.href = URL_REFINERIAS; }).id = 'lth-irref';
    } catch (e) { caja.textContent = 'No pude leer las cargas en camino (mira la consola)'; console.error('[LTH]', e); }
  }
  // Pantalla de transporte: destino elegido (su estación o la que tenga hueco), tipo por defecto; Espacio = transportar
  function mejorarTransporteCombustible() {
    const f = document.getElementById('transportfuel');
    if (!f) return;
    const plan = store.get('refinerias.destino', null);
    const opciones = [...f.querySelectorAll('input[name=transportcountry]')].map((i) => {
      const t = (i.closest('label') || i.closest('tr') || i.parentElement).textContent.replace(/\s+/g, ' ').replace(/ ?new ProgressBar.*$/, '').trim();
      return { i, pais: (t.match(/^(.+?)(?= \(Lleno\)| \+ €|$)/) || [])[1]?.trim(), lleno: /\(Lleno\)/.test(t) };
    });
    // Destino: el que se planeó en Refinerías; si no, su propio país (el que viene marcado) si cabe
    let elegido = plan && Date.now() - plan.t < 5 * 60 * 1000 && opciones.find((o) => o.pais === plan.destino && !o.lleno);
    if (!elegido) elegido = opciones.find((o) => o.i.checked && !o.lleno) || (CFG.refineriaOtroPais ? opciones.find((o) => !o.lleno) : null);
    if (elegido) { elegido.i.checked = true; elegido.i.dispatchEvent(new Event('change', { bubbles: true })); }
    // Velocidad según Ajustes (por defecto, inmediata)
    const PATRON_VEL = { defecto: /Defecto/i, rapida: /rápida|rapida/i, inmediata: /inmediata/i };
    const vel = [...f.querySelectorAll('input[name=transporttype]')].find((i) =>
      PATRON_VEL[CFG.transporteCombustible]?.test((i.closest('label') || i.closest('tr') || i.parentElement).textContent));
    if (vel) { vel.checked = true; vel.dispatchEvent(new Event('change', { bubbles: true })); }
    const velTxt = vel ? (vel.closest('label') || vel.closest('tr') || vel.parentElement).textContent.replace(/\s+/g, ' ').trim() : '';
    const caja = nota(elegido ? `Destino: <b>${elegido.pais}</b>${plan?.origen === elegido.pais ? ' (su estación)' : ''}` +
      (velTxt ? `<br><span class="lth-dim">${velTxt}</span>` : '') +
      '<br><b>Espacio</b>: transportar y volver a Refinerías'
      : '<span class="lth-mal">Su estación no tiene hueco</span>' + (CFG.refineriaOtroPais ? '' : '<br><span class="lth-dim">Elige otro país a mano si quieres (+2.700 €)</span>'));
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat || /input|textarea|select/i.test(e.target.tagName) || !elegido) return;
      e.preventDefault();
      store.set('volverRefinerias', Date.now());
      caja.innerHTML = 'Transportando…';
      f.querySelector('button, [type=submit]')?.click();
    });
  }
  // Tras transportar, de vuelta a Refinerías para seguir con Espacio
  function volverARefinerias() {
    const t = store.get('volverRefinerias', 0);
    if (!t || Date.now() - t > 20000) return false;
    store.set('volverRefinerias', 0);
    if (/concernoilrefineries/.test(location.search) && pagina === 'concernbuildings') return false;
    location.href = URL_REFINERIAS;
    return true;
  }


  // ===== 6.3 Rellenar refinerías de crudo: Espacio rellena la siguiente, como en la estación de servicio =====
  function mejorarRellenarRefinerias() {
    const hechos = new Set(); // rellenadas en esta visita
    const saltadas = new Set();
    const leer = () => {
      const tb = [...document.querySelectorAll('table')].find((t) => /Coste/.test(t.rows[0]?.textContent || ''));
      return [...(tb?.rows || [])].slice(1).map((r) => {
        const c = [...r.cells].map((x) => x.textContent.replace(/\s+/g, ' ').trim());
        const b = [...r.querySelectorAll('button')].find((x) => /Rellenar/.test(x.textContent));
        const [crudo] = barras(r.innerHTML);
        return { r, b, pais: c[0], precio: num((c[2] || '').match(/([\d.,]+) ?\/L/)?.[1]), coste: num((c[3] || '').replace('€', '')), crudo };
      }).filter((f) => f.pais && f.b);
    };
    const caro = (f) => CFG.crudoMaxEurL > 0 && f.precio > CFG.crudoMaxEurL;
    const pendientes = (fs) => fs.filter((f) => !f.b.disabled && f.coste > 0 && !hechos.has(f.pais) && !saltadas.has(f.pais) && !caro(f));
    const info = nota('');
    let pintando = false;
    function pintar(desplazar) {
      pintando = true;
      const fs = leer();
      const pend = pendientes(fs);
      fs.forEach((f) => {
        const fondo = hechos.has(f.pais) || f.b.disabled ? 'rgb(229, 231, 235)' : caro(f) ? 'rgb(254, 226, 226)' : f.coste > 0 ? '' : 'rgb(229, 231, 235)';
        if (f.r.style.backgroundColor !== fondo) f.r.style.backgroundColor = fondo;
        f.r.style.outline = '';
      });
      const sig = pend[0];
      if (sig) { sig.r.style.outline = '3px solid #3b82f6'; sig.r.style.outlineOffset = '-3px'; if (desplazar) sig.r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const total = pend.reduce((a, f) => a + f.coste, 0);
      info.innerHTML = pend.length
        ? `<b>${pend.length}</b> refinería(s) por rellenar · ${fmt(total)} €<br>Siguiente: <b>${sig.pais}</b> ${fmt(sig.coste)} € (${String(sig.precio).replace('.', ',')} €/L)` +
          '<br><b>Espacio</b>: rellenar y pasar a la siguiente · <b>S</b>: saltar'
        : '<span class="lth-ok">Todas las refinerías llenas ✓</span>' + (saltadas.size ? ` <span class="lth-dim">(${saltadas.size} saltada/s)</span>` : '') +
          '<br><b>Espacio</b>: volver a Refinerías para transportar';
      if (CFG.crudoMaxEurL > 0) info.innerHTML += `<br><span class="lth-dim">Se saltan las que pasan de ${CFG.crudoMaxEurL} €/L (en rojo)</span>`;
      setTimeout(() => { pintando = false; }, 0);
    }
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const sig = pendientes(leer())[0];
      if (e.code === 'Space') {
        e.preventDefault();
        if (!sig) { location.href = URL_REFINERIAS; return; } // todo relleno: a Refinerías para transportar
        hechos.add(sig.pais);
        sig.b.click();
        pintar(true);
      } else if (e.key.toLowerCase() === 's' && sig) { e.preventDefault(); saltadas.add(sig.pais); pintar(true); }
    });
    // El juego redibuja la fila al rellenar: se vuelve a pintar
    new MutationObserver(() => { if (!pintando) pintar(false); }).observe(document.body, { childList: true, subtree: true });
    pintar(true);
  }


  // ##################### 7. GARAJE Y COMPRAS: concesionario, fichas, neumáticos #####################

  // ===== 7.1 Concesionario: comprar en serie sin volver a la primera pestaña =====
  // Recuerda la pestaña y el modelo que compraste; tras la recarga los vuelve a abrir y marcar.
  // Espacio = comprar otra unidad del modelo marcado (UNA por pulsación). Clic en «Comprar» de otro modelo lo cambia.
  async function contarGaraje() {
    let camiones = 0, remolques = 0;
    for (const [param, prefijo] of [['ptrucks', 'Camión'], ['ptrailers', 'Remolque']]) {
      const vistos = new Set();
      for (let p = 1; p <= 50; p++) {
        const doc = await cargarDoc(`index.php?a=garage&${param}=${p}`);
        const antes = vistos.size;
        leerTarjetas(doc, prefijo).forEach((v) => vistos.add(v.nombre));
        if (vistos.size === antes) break;
      }
      if (prefijo === 'Camión') camiones = vistos.size; else remolques = vistos.size;
    }
    return { camiones, remolques };
  }

  function mejorarTienda(campo, clave, etiqueta) {
    const botones = [...document.querySelectorAll(`button[name="${campo}"]`)];
    if (!botones.length) return;
    const g = store.get(clave, null);
    // Reabre la pestaña donde estaba el modelo (en camiones hay varias pestañas)
    const pestana = (b) => { let p = b; while (p && !/tab-pane/.test(p.className || '')) p = p.parentElement; return p; };
    const marcado = g && botones.find((b) => b.value === g.modelo);
    if (marcado) {
      const p = pestana(marcado);
      if (p?.id) document.querySelector(`a[href="#${p.id}"]`)?.click();
      let tarjeta = marcado;
      for (let i = 0; i < 5 && tarjeta.parentElement; i++) tarjeta = tarjeta.parentElement;
      tarjeta.style.outline = '3px solid #3b82f6';
      setTimeout(() => marcado.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
    }
    // Al pulsar «Comprar» en cualquier modelo, se recuerda ese modelo y se cuenta la compra en la tanda.
    // La tanda se pone a cero con su botón; con objetivo, el Espacio deja de comprar al llegar.
    const a = (x) => (etiqueta === 'cabina' ? x.replace(/o(s?)$/, 'a$1') : x);
    const info = nota('');
    const pintar = () => {
      const t = store.get(clave, null);
      const n = t?.compradas || 0;
      const obj = t?.objetivo || 0;
      info.innerHTML = !t ? 'Pulsa «Comprar» en el modelo que quieras la primera vez'
        : `Modelo ${t.modelo} · ${a('comprados')} en esta tanda: <b>${n}${obj ? ` / ${obj}` : ''}</b>` +
          (obj && n >= obj ? `<br><span class="lth-ok">Objetivo cumplido ✓</span> (el Espacio ya no compra)`
            : `<br><b>Espacio</b>: comprar ${a('otro')} ${etiqueta} de este modelo${obj ? ` · faltan ${obj - n}` : ''}`);
    };
    botones.forEach((b) => b.addEventListener('click', () => {
      const prev = store.get(clave, null);
      const mismo = prev && prev.modelo === b.value;
      store.set(clave, { modelo: b.value, compradas: (mismo ? prev.compradas : 0) + 1, objetivo: mismo ? prev.objetivo || 0 : 0 });
      // La flota ha cambiado: la lista de vehículos y el balance por ciudad se vuelven a leer la próxima vez
      store.set('ids.truck', null); store.set('ids.trailer', null); store.set('flota.cache', null); store.set('edificios', null);
      pintar();
    }));
    pintar();
    boton('Empezar tanda nueva (cuenta a 0)', () => {
      const t = store.get(clave, null);
      if (t) store.set(clave, { ...t, compradas: 0 });
      pintar();
    }).classList.add('lth-sec');
    boton('Fijar cuántos comprar en esta tanda', () => {
      const t = store.get(clave, null);
      if (!t) { info.innerHTML += '<br><span class="lth-mal">Primero compra uno del modelo que quieras</span>'; return; }
      const v = parseInt(W.prompt(`¿Cuántos ${etiqueta === 'cabina' ? 'camiones' : 'remolques'} quieres comprar en esta tanda? (0 = sin límite)`, t.objetivo || store.get('nCamiones', 0) || 40), 10);
      if (!isFinite(v) || v < 0) return;
      store.set(clave, { ...t, objetivo: v, compradas: 0 });
      pintar();
    }).classList.add('lth-sec');
    boton('Contar lo que hay en el garaje', async (bt) => {
      bt.textContent = 'Contando…';
      const { camiones, remolques } = await contarGaraje();
      bt.textContent = `En el garaje: ${camiones} camiones · ${remolques} remolques`;
    });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.code !== 'Space') return;
      e.preventDefault();
      const t = store.get(clave, null);
      if (!t || (t.objetivo && t.compradas >= t.objetivo)) return;
      const b = botones.find((x) => x.value === t.modelo);
      if (b && !b.disabled) b.click();
    });
  }

  // ===== 7.2 Ficha de camión / remolque: montar accesorios y vender, de uno en uno =====
  // Camión: Espacio = montar navegación → montar bloqueo → ir al siguiente camión al que le falte algo.
  //         N = siguiente camión (al que le falte algo) · V = vender a concesionario (sin la confirmación) y pasar al siguiente.
  // Remolque: N = siguiente remolque · V = vender y pasar al siguiente.
  async function idsGaraje(tipo) {
    const clave = 'ids.' + tipo;
    const c = store.get(clave, null);
    if (c && Date.now() - c.t < 10 * 60 * 1000) return c.ids;
    const param = tipo === 'truck' ? 'ptrucks' : 'ptrailers';
    const ids = [];
    for (let p = 1; p <= 50; p++) {
      const doc = await cargarDoc(`index.php?a=garage&${param}=${p}`);
      const nuevos = [...doc.querySelectorAll(`[onclick*="garage_${tipo}&t="]`)]
        .map((b) => (b.getAttribute('onclick').match(/&t=(\d+)/) || [])[1]).filter((x) => x && !ids.includes(x));
      if (!nuevos.length) break;
      ids.push(...nuevos);
    }
    store.set(clave, { t: Date.now(), ids });
    return ids;
  }
  // Se lee lo que pone la ficha («Unidad de navegación: Montado»), no el botón: sin existencias no hay botón de montar
  const faltaAccesorio = (doc) => {
    const t = doc.body.textContent.replace(/\s+/g, ' ');
    // Montado si la ficha lo dice o si el botón ya es «Desmontar» (xxxinstall(0)), por si el juego solo redibuja el botón
    const desmontar = (id) => /\(0\)/.test(doc.getElementById(id)?.getAttribute('onclick') || '');
    return {
      nav: !/Unidad de navegación: Montado/.test(t) && !desmontar('navinstall'),
      lock: !/Bloqueo del tanque de combustible: Montado/.test(t) && !desmontar('ftlockinstall'),
    };
  };
  // Botón para montar lo que falta, si se puede (hace falta tenerlo en existencias)
  const botonMontar = (id) => {
    const b = document.getElementById(id);
    return b && !b.disabled && /\(1\)/.test(b.getAttribute('onclick') || '') ? b : null;
  };

  // Siguiente camión al que le falte algo, SIN abrir fichas por detrás (el juego frena si hay muchas llamadas):
  // se recuerda qué camiones están completos al pasar por ellos y se salta a esos.
  const completos = () => store.get('accesoriosCompletos', {});
  function marcarCompleto(id, ok) {
    const c = completos();
    if (ok) c[id] = 1; else delete c[id];
    store.set('accesoriosCompletos', c);
  }
  async function siguienteConFalta(actual) {
    const ids = await idsGaraje('truck');
    const c = completos();
    const i = ids.indexOf(actual);
    const orden = [...ids.slice(i + 1), ...ids.slice(0, Math.max(i, 0))];
    return orden.find((id) => !c[id]) || null;
  }
  function siguienteEnLista(ids, actual) {
    const i = ids.indexOf(actual);
    return i >= 0 && i + 1 < ids.length ? ids[i + 1] : null;
  }

  function mejorarFicha(tipo) {
    const actual = new URLSearchParams(location.search).get('t');
    // Venimos de cambiar los neumáticos camión a camión: comprobar que se han cambiado y abrir el siguiente
    const serie = store.get('neumSerie', null);
    if (tipo === 'truck' && serie && serie.t === actual && Date.now() - serie.ts < 60 * 1000) {
      store.set('neumSerie', null);
      const pct = num((document.body.innerHTML.match(/ProgressBar\('tirecondition',\s*0,\s*100,\s*([\d.]+)/) || [])[1]);
      if (isFinite(pct) && pct < NEUM_MIN) {
        nota(`<span class="lth-mal">🛞 El cambio no se ha hecho (sigue al ${pct} %)</span>: revisa el aviso del juego`);
      } else {
        store.set('neumaticosT', { ...neumaticosT(), [actual]: { tipo: serie.tipo, pct: isFinite(pct) ? Math.round(pct) : serie.pct, t: Date.now() } });
        marcarNeumaticoHecho(actual);
        const aviso = nota('🛞 Neumáticos cambiados ✓ · abriendo el siguiente camión…');
        siguienteCamionNeumaticos(actual).then((s) => {
          if (s) location.href = `index.php?a=garage_truck_wtires&t=${s}`;
          else { aviso.innerHTML = '🛞 <b>Flota revisada ✓</b>'; boton('Vender los gastados', () => { location.href = 'index.php?a=company_tires'; }); }
        });
        return;
      }
    }
    const esCamion = tipo === 'truck';
    const falta = esCamion ? faltaAccesorio(document) : { nav: false, lock: false };
    if (esCamion) marcarCompleto(actual, !falta.nav && !falta.lock);
    if (esCamion) {
      const pct = num((document.body.innerHTML.match(/ProgressBar\('tirecondition',\s*0,\s*100,\s*([\d.]+)/) || [])[1]);
      const id = (document.body.textContent.replace(/\s+/g, ' ').match(/Camión ([\d.]+)/) || [])[1];
      if (id && isFinite(pct)) store.set('neumaticos', { ...store.get('neumaticos', {}), [id]: { pct: Math.round(pct), t: Date.now() } });
    }
    const temporada = store.get('temporada', '');
    const neum = (document.body.innerText.match(/Neumáticos:\s*\n?\s*([^\n]+)/) || [])[1] || '';
    const avisoNeum = esCamion && ((temporada === 'Invierno' && !/invierno/i.test(neum)) || (temporada === 'Verano' && !/verano/i.test(neum)));
    const info = nota(
      (esCamion
        ? `Navegación: ${falta.nav ? '✗' : '✓'} · Bloqueo: ${falta.lock ? '✗' : '✓'}` +
          (neum ? `<br>Neumáticos: ${neum}${temporada ? ` (estación: ${temporada})` : ''}${avisoNeum ? ' <b style="color:#f87171">⚠ cambiar</b>' : ''}` : '') +
          '<br><b>Espacio</b>: montar lo que falte y luego ir al siguiente · <b>N</b> siguiente'
        : '<b>N</b> siguiente remolque') +
      '<br><b>V</b>: vender a concesionario (sin confirmación) y pasar al siguiente');
    const estado = nota('');

    // Tras vender, la página se recarga en otro sitio: si hay un «siguiente» pendiente, se abre
    async function irSiguiente() {
      if (esCamion) {
        const s = await siguienteConFalta(actual);
        if (s) location.href = `index.php?a=garage_truck&t=${s}`;
        else estado.textContent = 'Todos los camiones tienen los accesorios ✓';
      } else {
        const s = siguienteEnLista(await idsGaraje('trailer'), actual);
        if (s) location.href = `index.php?a=garage_trailer&t=${s}`;
        else estado.textContent = 'No hay más remolques';
      }
    }
    let vendiendo = false;
    document.addEventListener('keydown', async (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space' && esCamion) {
        e.preventDefault();
        // Se relee en cada pulsación: el juego actualiza el botón sin recargar la página
        const f = faltaAccesorio(document);
        const b = (f.nav && botonMontar('navinstall')) || (f.lock && botonMontar('ftlockinstall')) || null;
        if ((f.nav || f.lock) && !b && !estado.dataset.sinStock) {
          // Falta algo pero no hay con qué montarlo: se avisa una vez y la siguiente pulsación pasa al siguiente
          estado.dataset.sinStock = '1';
          estado.innerHTML = `<span class="lth-mal">Sin existencias de ${[f.nav && 'navegación', f.lock && 'bloqueo'].filter(Boolean).join(' ni ')}</span>: cómpralo en la Tienda. Este camión sigue en la lista de pendientes. <b>Espacio</b> pasa al siguiente`;
          return;
        }
        if (b) {
          b.click();
          if (W.jQuery) W.jQuery(W.document).one('ajaxComplete', () => setTimeout(() => {
            const g = faltaAccesorio(document);
            marcarCompleto(actual, !g.nav && !g.lock);
            info.innerHTML = info.innerHTML.replace(/Navegación: [✓✗] · Bloqueo: [✓✗]/, `Navegación: ${g.nav ? '✗' : '✓'} · Bloqueo: ${g.lock ? '✗' : '✓'}`);
          }, 100));
        } else irSiguiente();
      } else if (k === 'n') {
        e.preventDefault();
        irSiguiente();
      } else if (k === 'v') {
        // Una V vende: se envía el formulario de venta del juego directamente, sin su ventanita de «¿Seguro? Sí / No»
        // (es lo mismo que pulsar «Sí»). Pulsaciones repetidas o mantenidas no venden dos veces
        e.preventDefault();
        if (e.repeat || vendiendo) return;
        const form = document.getElementById(`sell${tipo}`) || document.querySelector(`[name="submit-sell${tipo}"]`)?.closest('form');
        if (!form) { estado.innerHTML = '<b style="color:#f87171">No encuentro el botón de vender</b>'; return; }
        vendiendo = true;
        estado.innerHTML = '<b style="color:#f87171">Vendiendo…</b>';
        const ids = await idsGaraje(tipo);
        store.set('tras.venta', { t: Date.now(), tipo, siguiente: siguienteEnLista(ids, actual) });
        store.set('ids.' + tipo, { t: Date.now(), ids: ids.filter((x) => x !== actual) });
        store.set('flota.cache', null);
        if (W.jQuery) W.jQuery(form).trigger('submit');
        else {
          // Sin jQuery a mano: el botón abre la confirmación y se pulsa su «Sí»
          document.querySelector(`[name="submit-sell${tipo}"]`)?.click();
          setTimeout(() => [...document.querySelectorAll('.popover .btn, .popover a')].find((x) => /^s[ií]$/i.test(x.textContent.trim()))?.click(), 300);
        }
        setTimeout(() => { vendiendo = false; }, 5000);
      } else return;
    });
  }

  // Después de vender: si el juego nos deja en otra página, se abre el siguiente vehículo de la lista
  function continuarTrasVenta() {
    const v = store.get('tras.venta', null);
    if (!v || Date.now() - v.t > 15000) return false;
    store.set('tras.venta', null);
    if (v.siguiente && !(pagina === `garage_${v.tipo}` && new URLSearchParams(location.search).get('t') === v.siguiente)) {
      location.href = `index.php?a=garage_${v.tipo}&t=${v.siguiente}`;
      return true;
    }
    return false;
  }

  // ===== 7.3 Garaje: exportar toda la flota =====
  function leerTarjetas(doc, prefijo) {
    const re = new RegExp('^' + prefijo + ' [\\d.]+$');
    const titulos = [...doc.querySelectorAll('div, h3, h4, h5, span, b')].filter((e) =>
      re.test(e.textContent.trim()) && ![...e.children].some((h) => re.test(h.textContent.trim())));
    return titulos.map((t) => {
      let c = t;
      while (c.parentElement && !/Información/.test(c.textContent)) c = c.parentElement;
      const txt = c.textContent.replace(/\s+/g, ' ');
      const btn = c.querySelector('[onclick*="&t="]');
      const id = btn ? (btn.getAttribute('onclick').match(/&t=(\d+)/) || [])[1] : '';
      return {
        tipo: prefijo,
        nombre: t.textContent.trim(),
        id: id || '',
        edad_anios: num((txt.match(/([\d,]+) años/) || [])[1]),
        condicion: num((txt.match(/(\d+) %/) || [])[1]),
        localizacion: ((txt.match(/% (.+?) €/) || [])[1] || '').trim(),
        valor: num((txt.match(/€ ([\d.]+)/) || [])[1]),
        accion: ((txt.match(/Acción: (.+?) (Reparar|Información)/) || [])[1] || '').trim(),
      };
    });
  }

  async function exportarFlota(b) {
    b.disabled = true;
    const original = b.textContent;
    const flota = [];
    try {
      for (const [param, prefijo] of [['ptrucks', 'Camión'], ['ptrailers', 'Remolque']]) {
        for (let p = 1; p <= 50; p++) {
          b.textContent = `Leyendo ${prefijo.toLowerCase()}s, pág. ${p}…`;
          const doc = await cargarDoc(`index.php?a=garage&${param}=${p}`);
          const antes = flota.length;
          leerTarjetas(doc, prefijo).forEach((v) => {
            if (!flota.some((f) => f.nombre === v.nombre)) flota.push(v);
          });
          if (flota.length === antes) break;
        }
      }
      const cols = ['tipo', 'nombre', 'id', 'edad_anios', 'condicion', 'localizacion', 'valor', 'accion'];
      const csv = ['fecha;' + cols.join(';'),
        ...flota.map((f) => hoy() + ';' + cols.map((k) => String(f[k]).replace('.', ',')).join(';'))].join('\n');
      copiar(csv, `flota_${hoy()}.csv`);
      b.textContent = `${flota.length} vehículos copiados ✓`;
    } catch (e) {
      console.error('[LTH]', e);
      b.textContent = 'Error, mira la consola';
    }
    setTimeout(() => { b.textContent = original; b.disabled = false; }, 4000);
  }

  // Aviso de renovación: edad media de la flota, coste del desgaste y si compensa rehacerla ya
  async function avisoRenovacion() {
    const info = nota('Calculando el desgaste de la flota…');
    // Como mucho una vez cada 10 minutos, para no hacer demasiadas llamadas al juego
    const cache = store.get('avisoRenovacion', null);
    if (cache && Date.now() - cache.t < 10 * 60 * 1000) { info.innerHTML = cache.html; return; }
    try {
      const flota = [];
      for (const [param, prefijo] of [['ptrucks', 'Camión'], ['ptrailers', 'Remolque']]) {
        for (let p = 1; p <= 50; p++) {
          const doc = p === 1 && param === 'ptrucks' ? document : await cargarDoc(`index.php?a=garage&${param}=${p}`);
          const antes = flota.length;
          leerTarjetas(doc, prefijo).forEach((v) => { if (!flota.some((f) => f.nombre === v.nombre)) flota.push(v); });
          if (flota.length === antes) break;
        }
      }
      const edades = flota.map((f) => f.edad_anios).filter((x) => isFinite(x));
      if (!edades.length) { info.textContent = ''; return; }
      const edad = edades.reduce((a, b) => a + b, 0) / edades.length;
      store.set('edadFlota', edad);
      const camiones = flota.filter((f) => f.tipo === 'Camión').length;
      // Sobrecoste de mantenimiento frente a vehículos nuevos, por conjunto y día
      const extraDia = CFG.mantPorAnioKm * edad * CFG.kmPorDia;
      // Coste de renovar un conjunto: el primer día de depreciación (el concesionario paga el valor íntegro)
      const coste = CFG.precioCabina * CFG.depCabinaPct + CFG.precioRemolque * CFG.depRemolquePct + CFG.costeRenovarExtra;
      // El sobrecoste crece lineal con la edad: el óptimo es renovar cada √(2·coste/crecimiento) días
      const crece = CFG.mantPorAnioKm * 0.25 * CFG.kmPorDia;
      const diasOptimos = Math.sqrt((2 * coste) / crece);
      const edadOptima = diasOptimos / 4;
      const toca = edad >= edadOptima;
      info.innerHTML = `<b>Desgaste de la flota</b><br>Edad media: ${edad.toFixed(1).replace('.', ',')} años · mant. ${mantKm().toFixed(2).replace('.', ',')} €/km` +
        `<br>Sobrecoste frente a nuevos: ${fmt(extraDia)} €/día por camión, ${fmt(extraDia * camiones)} €/día la flota` +
        `<br>Compensa renovar a partir de ~${edadOptima.toFixed(1).replace('.', ',')} años (${fmt(diasOptimos)} días)` +
        `<br><b style="color:${toca ? '#f87171' : '#86efac'}">${toca ? '⚠ Vale la pena rehacer la flota ya' : '✓ Aún no compensa renovar'}</b>`;
      store.set('avisoRenovacion', { t: Date.now(), html: info.innerHTML });
    } catch (e) {
      console.error('[LTH]', e);
      info.textContent = 'No pude calcular el desgaste (mira la consola)';
    }
  }

  // ===== 7.4 Cambio de neumáticos de temporada =====
  // Los juegos se compran de uno en uno en la Tienda general; luego el Garaje cambia TODA la flota de una vez
  // («Neumáticos de invierno/verano»), montando los juegos que haya en el almacén.
  const SIGUIENTE_TEMP = { Primavera: 'Verano', Verano: 'Otoño', Otoño: 'Invierno', Invierno: 'Primavera' };
  // Qué juego toca: el de la estación actual si es invierno o verano; en otoño, invierno; en primavera, verano
  function tipoNeumaticoQueToca() {
    const t = store.get('temporada', '');
    if (t === 'Invierno' || t === 'Otoño') return 'invierno';
    if (t === 'Verano' || t === 'Primavera') return 'verano';
    return store.get('neumaticoElegido', 'invierno');
  }
  function mejorarTiendaNeumaticos() {
    const cajaDe = (tipo) => [...document.querySelectorAll('button, a')].filter((b) => /Comprar/.test(b.textContent)).map((b) => {
      let c = b;
      for (let i = 0; i < 5 && c.parentElement; i++) { c = c.parentElement; if (/Neumáticos de (invierno|verano)/.test(c.textContent)) break; }
      return { b, c };
    }).find((x) => new RegExp(`Neumáticos de ${tipo} \\(1 Juego\\)`).test(x.c.textContent) && !new RegExp(`Neumáticos de ${tipo === 'invierno' ? 'verano' : 'invierno'} \\(1 Juego\\)`).test(x.c.textContent));
    let tipo = store.get('neumaticoElegido', null) || tipoNeumaticoQueToca();
    const camiones = store.get('nCamiones', 0) || leerCamionesGaraje(document).length;
    const comprados = { n: 0 };
    const info = nota('');
    const tienes = () => num((cajaDe(tipo)?.c.textContent.match(/Tienes: (\d+)/) || [])[1]);
    // Con plan de cambio: comprar justo los que faltan y luego ir a cambiarlos
    const plan = planNeumaticos();
    const conPlan = plan && plan.comprar > 0;
    if (conPlan) tipo = plan.tipo;
    const pintarPlan = () => {
      const quedan = Math.max(0, plan.comprar - comprados.n);
      info.innerHTML = `🛞 Para cambiar ${plan.cola.length} camión(es) faltan juegos de <b>${tipo}</b>: comprados <b>${comprados.n} / ${plan.comprar}</b>` +
        (quedan ? `<br><b>Espacio</b>: comprar uno (2.000 €) · faltan ${quedan}` : '<br><span class="lth-ok">Comprados ✓</span> · <b>Espacio</b>: ir a cambiarlos');
    };
    const pintar = () => {
      if (conPlan) return pintarPlan();
      const x = cajaDe(tipo);
      document.querySelectorAll('.lth-neu-sel').forEach((e) => { e.style.outline = ''; e.classList.remove('lth-neu-sel'); });
      if (x) { x.c.classList.add('lth-neu-sel'); x.c.style.outline = '3px solid #3b82f6'; }
      const t = tienes() + 0;
      const objetivo = camiones || 0;
      const faltan = objetivo ? Math.max(0, objetivo - (isFinite(t) ? t : comprados.n)) : null;
      const temp = store.get('temporada', '');
      info.innerHTML = `🛞 Neumáticos de <b>${tipo}</b>` + (temp ? ` <span class="lth-dim">(ahora ${temp}, luego ${SIGUIENTE_TEMP[temp]})</span>` : '') +
        `<br>Tienes ${isFinite(t) ? t : '?'}${objetivo ? ` de ${objetivo} (uno por camión)` : ''} · comprados ahora: ${comprados.n}` +
        (faltan === 0 ? '<br><span class="lth-ok">Ya tienes uno para cada camión ✓</span> → Garaje: «Neumáticos de ' + tipo + '» los cambia todos'
          : `<br><b>Espacio</b>: comprar un juego (2.000 €)${faltan ? ` · faltan ${faltan}` : ''} · <b>I</b>/<b>V</b>: invierno/verano`);
    };
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'i' || k === 'v') { tipo = k === 'i' ? 'invierno' : 'verano'; store.set('neumaticoElegido', tipo); pintar(); return; }
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (conPlan) {
        if (comprados.n >= plan.comprar) { const p = planNeumaticos(); p.comprar = 0; store.set('neumPlan', p); irConPlan(p); return; }
        const x = cajaDe(tipo);
        if (!x || x.b.disabled) return;
        x.b.click();
        comprados.n++;
        setTimeout(pintar, 600);
        return;
      }
      const t = tienes();
      if (camiones && isFinite(t) && t >= camiones) { pintar(); return; } // ya hay uno por camión
      const x = cajaDe(tipo);
      if (!x || x.b.disabled) return;
      x.b.click();
      comprados.n++;
      setTimeout(pintar, 600);
    });
    new MutationObserver(() => { if (!info.dataset.pintando) { info.dataset.pintando = '1'; setTimeout(() => { pintar(); delete info.dataset.pintando; }, 50); } })
      .observe(document.querySelector('.page-content') || document.body, { childList: true, subtree: true, characterData: true });
    boton('Ir al Garaje para cambiarlos todos', () => { location.href = 'index.php?a=garage'; }).classList.add('lth-sec');
    pintar();
  }
  // ===== 7.5 Cambiar neumáticos camión a camión (cuando el «todos» no sirve: mismo tipo, pero gastados) =====
  // «Neumáticos de verano» en el Garaje no toca los camiones que ya llevan verano, aunque estén al 8 %.
  // Aquí, en la página «Cambiar» de cada camión, Espacio monta el mejor juego del almacén del tipo que toca
  // y abre el siguiente camión. Una pulsación = un camión.
  const NEUM_MIN = 20; // por debajo de este % se cambian
  const tipoTxt = (t) => (t === 'invierno' ? 'Invierno' : 'Verano');
  function leerNeumaticosCamion(doc) {
    return [...doc.querySelectorAll('tr')].map((r) => {
      const c = [...r.cells].map((x) => x.textContent.replace(/\s+/g, ' ').trim());
      if (!/^(Verano|Invierno)$/.test(c[1] || '')) return null;
      const b = r.querySelector('button[onclick^="tireswitch("]');
      return { tipo: c[1], pct: num(c[2]), actual: /Actual/.test(c[3] || ''), id: b && (b.getAttribute('onclick').match(/\((\d+)/) || [])[1], b };
    }).filter(Boolean);
  }
  // Camiones que ya se sabe que están bien (vistos en esta página en las últimas 12 h) no se vuelven a abrir
  const neumaticosT = () => store.get('neumaticosT', {});
  const camionBien = (v, tipo) => v && Date.now() - v.t < 60 * 60 * 1000 && v.tipo === tipoTxt(tipo) && v.pct >= NEUM_MIN;
  // Solo los camiones aparcados (en carretera no se pueden cambiar). Se mira la página «Cambiar» de cada uno
  // que no se haya visto en 12 h (una lectura por camión, en fila) y se guarda la lista de gastados 5 min.
  async function escanearNeumaticos(progreso = () => {}, forzar = false) {
    const tipo = tipoNeumaticoQueToca();
    const { camiones } = await datosFlota(true);
    const aparcados = camiones.filter((c) => c.t && c.loc && c.loc !== 'En camino' && c.acc !== 'Conduciendo');
    const gastados = [];
    let i = 0;
    for (const c of aparcados) {
      i++;
      let v = neumaticosT()[c.t];
      // Con el premium un solo viaje gasta mucho neumático: al buscar a mano se mira siempre de nuevo
      if (forzar || !v || Date.now() - v.t > 10 * 60 * 1000) {
        progreso(`revisando ${i}/${aparcados.length}…`);
        const actual = leerNeumaticosCamion(await cargarDoc(`index.php?a=garage_truck_wtires&t=${c.t}`)).find((x) => x.actual);
        if (actual) { v = { tipo: actual.tipo, pct: actual.pct, t: Date.now() }; store.set('neumaticosT', { ...neumaticosT(), [c.t]: v }); }
      }
      if (v && !camionBien(v, tipo)) gastados.push({ t: c.t, nombre: c.id, loc: c.loc, tipo: v.tipo, pct: v.pct });
    }
    gastados.sort((a, b) => a.pct - b.pct);
    store.set('neumScan', { t: Date.now(), gastados, aparcados: aparcados.length });
    return gastados;
  }
  // Plan de cambio: la cola de camiones a cambiar, los ya hechos y cuántos juegos faltan por comprar.
  // Con cola fija el «siguiente» es siempre el mismo venga de donde venga (antes podía saltarse alguno).
  async function stockNeumaticos(tipoT) {
    const doc = await cargarDoc('index.php?a=company_tires');
    return [...doc.querySelectorAll('tr[id^="row-tires"]')].filter((r) => r.cells[1]?.textContent.trim() === tipoT && num(r.cells[2]?.textContent) >= NEUM_MONTAR).length;
  }
  async function prepararPlanNeumaticos(gastados) {
    const tipo = tipoNeumaticoQueToca();
    const stock = await stockNeumaticos(tipoTxt(tipo));
    const plan = { t: Date.now(), tipo, cola: gastados.map((g) => g.t), nombres: Object.fromEntries(gastados.map((g) => [g.t, g.nombre])), hechos: {}, comprar: Math.max(0, gastados.length - stock), stock };
    store.set('neumPlan', plan);
    return plan;
  }
  const planNeumaticos = () => { const p = store.get('neumPlan', null); return p && Date.now() - p.t < 60 * 60 * 1000 ? p : null; };
  const marcarNeumaticoHecho = (t) => { const p = planNeumaticos(); if (p) { p.hechos[t] = true; store.set('neumPlan', p); } };
  function irConPlan(plan) {
    if (plan.comprar > 0) { store.set('neumaticoElegido', plan.tipo); location.href = 'index.php?a=shopcompany'; }
    else if (plan.cola.length) location.href = `index.php?a=garage_truck_wtires&t=${plan.cola.find((t) => !plan.hechos[t]) || plan.cola[0]}`;
  }
  async function siguienteCamionNeumaticos(actual) {
    const plan = planNeumaticos();
    if (plan) return plan.cola.find((t) => !plan.hechos[t] && t !== actual) || null;
    let scan = store.get('neumScan', null);
    if (!scan || Date.now() - scan.t > 5 * 60 * 1000) scan = { gastados: await escanearNeumaticos() };
    const tipo = tipoNeumaticoQueToca();
    return scan.gastados.find((g) => g.t !== actual && !camionBien(neumaticosT()[g.t], tipo))?.t || null;
  }
  function mejorarCambioNeumaticos() {
    const t = new URLSearchParams(location.search).get('t');
    const tipo = tipoNeumaticoQueToca();
    const lista = leerNeumaticosCamion(document);
    const actual = lista.find((x) => x.actual);
    if (actual) store.set('neumaticosT', { ...neumaticosT(), [t]: { tipo: actual.tipo, pct: actual.pct, t: Date.now() } });
    const hayQueCambiar = !actual || actual.tipo !== tipoTxt(tipo) || actual.pct < NEUM_MIN;
    const mejor = juegoUtil(lista, tipoTxt(tipo), NEUM_MONTAR);
    if (mejor && hayQueCambiar) { mejor.b.closest('tr').style.outline = '3px solid #3b82f6'; }
    const ids = store.get('ids.truck', null)?.ids || [];
    const pos = ids.indexOf(t);
    const info = nota(`🛞 Toca <b>${tipo}</b>${pos >= 0 ? ` · camión ${pos + 1} de ${ids.length}` : ''}<br>` +
      (actual ? `Lleva ${actual.tipo.toLowerCase()} al ${actual.pct} %` : 'No veo el juego actual') +
      (!hayQueCambiar ? ' <span class="lth-ok">✓ bien</span><br><b>Espacio</b>: siguiente camión'
        : mejor ? `<br><b>Espacio</b>: montar ${mejor.tipo.toLowerCase()} al ${mejor.pct} % y pasar al siguiente`
          : `<br><span class="lth-mal">No te quedan juegos de ${tipo} en el almacén</span><br><b>Espacio</b>: ir a comprar los que faltan y volver`));
    const siguiente = async () => {
      info.innerHTML += '<br><span class="lth-dim">Buscando el siguiente…</span>';
      const s = await siguienteCamionNeumaticos(t);
      if (s) location.href = `index.php?a=garage_truck_wtires&t=${s}`;
      else { info.innerHTML = '🛞 <b>Flota revisada ✓</b><br><span class="lth-dim">Los juegos gastados quedan en el almacén: en Garaje → Neumáticos, Espacio los vende de uno en uno</span>'; boton('Vender los gastados', () => { location.href = 'index.php?a=company_tires'; }); }
    };
    let ocupado = false;
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
      e.preventDefault();
      if (ocupado) return;
      if (!hayQueCambiar) { ocupado = true; siguiente(); return; }
      if (!mejor) {
        // Sin juegos en el almacén: a comprar los que faltan de la cola y de vuelta aquí
        const p = planNeumaticos() || { t: Date.now(), tipo, cola: [t], nombres: {}, hechos: {} };
        p.comprar = Math.max(1, p.cola.filter((x) => !p.hechos[x]).length);
        store.set('neumPlan', p);
        store.set('neumaticoElegido', tipo);
        location.href = 'index.php?a=shopcompany';
        return;
      }
      if (mejor.b.disabled) return;
      ocupado = true;
      // Tras el cambio, el juego lleva a la ficha del camión: allí se recoge esta marca y se sigue con el siguiente
      store.set('neumSerie', { t, tipo: mejor.tipo, pct: mejor.pct, ts: Date.now() });
      // Cuando el juego confirma el cambio, se apunta y se pasa al siguiente camión
      if (W.jQuery) W.jQuery(W.document).one('ajaxComplete', () => setTimeout(() => {
        const st = (document.getElementById('status')?.textContent || '').replace(/\s+/g, ' ').trim();
        if (/error|no puedes|no tienes|no se puede/i.test(st)) { ocupado = false; nota(`<span class="lth-mal">${st}</span>`); return; }
        store.set('neumaticosT', { ...neumaticosT(), [t]: { tipo: mejor.tipo, pct: mejor.pct, t: Date.now() } });
        marcarNeumaticoHecho(t);
        siguiente();
      }, 300));
      mejor.b.click();
    });
    boton('Siguiente camión →', () => { ocupado = true; siguiente(); }).classList.add('lth-sec');
  }
  // Garaje → Neumáticos: Espacio vende el juego más gastado (por debajo del mínimo), uno por pulsación.
  // Se cobra su valor según el estado (al 8 %, el 8 % de lo que costó), así que no se pierde dinero.
  function mejorarNeumaticosAlmacen() {
    // El juego vende por detrás y vuelve a dibujar la tabla sin recargar: se relee en cada pulsación
    const leer = () => [...document.querySelectorAll('tr[id^="row-tires"]')].map((r) => ({
      r, tipo: r.cells[1]?.textContent.trim(), pct: num(r.cells[2]?.textContent), b: r.querySelector('button[name="sell-tires"]'),
    })).filter((x) => x.b && document.body.contains(x.r));
    const gastadosDe = (filas) => filas.filter((x) => x.pct < NEUM_MIN).sort((a, b) => a.pct - b.pct);
    const info = nota('');
    let vendidos = 0, pendiente = null, pintando = false;
    const pintar = () => {
      pintando = true;
      const filas = leer();
      const gastados = gastadosDe(filas);
      const cuenta = {};
      filas.forEach((x) => { const k = `${x.tipo}${x.pct < NEUM_MIN ? ' gastados' : ''}`; cuenta[k] = (cuenta[k] || 0) + 1; });
      filas.forEach((x) => { x.r.style.outline = ''; x.r.style.background = x.pct < NEUM_MIN ? '#fee2e2' : ''; });
      if (gastados[0]) gastados[0].r.style.outline = '3px solid #3b82f6';
      info.innerHTML = '🛞 En el almacén: ' + Object.entries(cuenta).map(([k, v]) => `${k}: <b>${v}</b>`).join(' · ') +
        (vendidos ? ` · vendidos ahora: ${vendidos}` : '') +
        (gastados.length ? `<br><b>Espacio</b>: vender el más gastado (${gastados[0].tipo} ${gastados[0].pct} %) · quedan ${gastados.length}`
          : `<br><span class="lth-ok">Ninguno por debajo del ${NEUM_MIN} % ✓</span>`);
      setTimeout(() => { pintando = false; }, 0);
    };
    pintar();
    let espera;
    new MutationObserver(() => {
      if (pintando) return;
      // La fila vendida ha desaparecido (o la tabla se ha redibujado): ya se puede vender la siguiente
      if (pendiente && !document.body.contains(pendiente)) pendiente = null;
      clearTimeout(espera);
      espera = setTimeout(pintar, 150);
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
      e.preventDefault();
      if (pendiente) return; // esperando a que el juego confirme la venta anterior
      const x = gastadosDe(leer())[0];
      if (!x || x.b.disabled) return;
      pendiente = x.r;
      setTimeout(() => { pendiente = null; }, 4000); // por si el juego no quita la fila
      vendidos++;
      x.b.click();
    });
  }
  // En el Garaje: señalar el botón que cambia toda la flota y cuántos camiones van mal
  function neumaticosGaraje() {
    const tipo = tipoNeumaticoQueToca();
    const enlace = [...document.querySelectorAll('a')].find((a) => a.textContent.trim() === `Neumáticos de ${tipo}`);
    if (enlace) { enlace.style.outline = '2px solid #3b82f6'; enlace.style.fontWeight = '700'; }
    const vistos = store.get('neumaticos', {});
    const gastados = Object.values(vistos).filter((v) => v.pct < 20).length;
    nota(`🛞 Toca neumáticos de <b>${tipo}</b>` + (gastados ? ` · <span class="lth-mal">${gastados} camión(es) con neumáticos bajo el 20 %</span>` : '') +
      `<br><span class="lth-dim">Compra un juego por camión en la Tienda general (Espacio) y luego «Opciones → Neumáticos de ${tipo}» aquí los cambia todos</span>`);
    boton(`Comprar neumáticos de ${tipo}`, () => { store.set('neumaticoElegido', tipo); location.href = 'index.php?a=shopcompany'; }).classList.add('lth-sec');
    // «Todos a verano» no cambia los que ya llevan verano aunque estén gastados: uno a uno con Espacio
    // Buscar gastados entre los aparcados y enseñarlos (clic en uno para ir a cambiarlo)
    const lista = nota('');
    const pintarLista = (gastados, aparcados) => {
      lista.innerHTML = !gastados.length ? `🛞 Aparcados con neumáticos bien ✓ <span class="lth-dim">(${aparcados} revisados; los que circulan se miran al aparcar)</span>`
        : `🛞 <b>${gastados.length}</b> aparcado(s) con neumáticos gastados o del tipo equivocado:<br>` +
          gastados.map((g) => `<a href="index.php?a=garage_truck_wtires&t=${g.t}" style="color:inherit">Camión ${g.nombre}</a> · ${g.tipo.toLowerCase()} ${g.pct} % · ${g.loc}`).join('<br>');
    };
    const prev = store.get('neumScan', null);
    if (prev && Date.now() - prev.t < 5 * 60 * 1000) pintarLista(prev.gastados, prev.aparcados);
    // Lo buscado hace menos de 2 min se reutiliza (para saber cuántos comprar sin esperar); «Mirar de nuevo» fuerza
    const buscar = async (b, forzar) => {
      const previo = store.get('neumScan', null);
      const reciente = !forzar && previo && Date.now() - previo.t < 2 * 60 * 1000;
      const gastados = reciente ? previo.gastados : await escanearNeumaticos((t) => { b.textContent = `🛞 ${t}`; }, true);
      pintarLista(gastados, store.get('neumScan', {}).aparcados || 0);
      if (reciente) lista.innerHTML += `<br><span class="lth-dim">(visto hace ${Math.round((Date.now() - previo.t) / 1000)} s)</span>`;
      if (!gastados.length) { b.textContent = '🛞 Buscar otra vez'; b.onclick = () => buscar(b, true); return; }
      b.textContent = '🛞 Comprobando almacén de neumáticos…';
      const plan = await prepararPlanNeumaticos(gastados);
      lista.innerHTML += `<br>En el almacén: <b>${plan.stock}</b> juego(s) de ${plan.tipo} buenos` + (plan.comprar ? ` · <span class="lth-mal">faltan ${plan.comprar}</span>` : ' ✓');
      b.textContent = plan.comprar ? `🛞 Comprar ${plan.comprar} y cambiar los ${gastados.length}` : `🛞 Cambiar los ${gastados.length} (Espacio en cada uno)`;
      b.onclick = () => irConPlan(plan);
    };
    const bBuscar = boton('🛞 Buscar gastados entre los aparcados', (b) => buscar(b, false));
    boton('↻ Mirar neumáticos de nuevo', () => buscar(bBuscar, true)).classList.add('lth-sec');
  }


  // ##################### 8. PERSONAL: licencias, traslados, jubilaciones, contratar #####################

  // ===== 8.1 Licencias de camioneros: ir de uno en uno sin volver a la lista =====
  // Lee la lista de empleados (2 páginas, guardada 10 min) y salta solo a los que no llegan a licenciaObjetivo.
  // En la página de licencias: Espacio = sacar la siguiente licencia; si ya llega al objetivo, pasa al siguiente camionero.
  const ESCALERA = [/b[aá]sic|defecto/i, /contenedor/i, /volquete/i, /refrigerad/i, /l[ií]quido/i, /\bbajo/i, /qu[ií]mico/i, /radi(o)?activo/i, /pesado/i];
  const nivelLic = (txt) => { const i = ESCALERA.findIndex((re) => re.test(txt || '')); return i < 0 ? 0 : i; };
  async function camionerosSinLicencia() {
    const c = store.get('licencias.cola', null);
    if (c && Date.now() - c.t < 10 * 60 * 1000) return c.ids;
    const ids = [];
    const objetivo = nivelLic(CFG.licenciaObjetivo);
    for (let p = 1; p <= 10; p++) {
      const doc = await cargarDoc(`index.php?a=employees&ptruckers=${p}`);
      const filas = [...doc.querySelectorAll('tr[onclick*="employees_select&e="]')].filter((r) => /Camionero \d/.test(r.textContent));
      const nuevos = filas.map((r) => ({ id: (r.getAttribute('onclick').match(/e=(\d+)/) || [])[1], lic: (r.textContent.replace(/\s+/g, ' ').match(/\d+% (\S+)/) || [])[1] }))
        .filter((x) => x.id && !ids.some((y) => y.id === x.id));
      if (!nuevos.length) break;
      ids.push(...nuevos);
    }
    const cola = ids.filter((x) => nivelLic(x.lic) < objetivo).map((x) => x.id);
    store.set('licencias.cola', { t: Date.now(), ids: cola });
    return cola;
  }
  function quitarDeCola(id) {
    const c = store.get('licencias.cola', null);
    if (c) store.set('licencias.cola', { ...c, ids: c.ids.filter((x) => x !== id) });
  }
  async function irSiguienteCamionero(actual, aviso) {
    const cola = (await camionerosSinLicencia()).filter((x) => x !== actual);
    if (cola.length) location.href = `index.php?a=employees_upgrade&e=${cola[0]}`;
    else if (aviso) aviso.textContent = `Todos los camioneros tienen la licencia de ${CFG.licenciaObjetivo} ✓`;
  }

  // Subir licencias en lote (sin ir ficha por ficha): cada llamada saca la siguiente licencia de ese camionero,
  // como el botón de su página. Se para en el primero que el juego rechace (dinero, nivel…) y lo dice
  async function subirLicenciasEnLote(aviso = () => {}) {
    store.set('licencias.cola', null);
    const objetivo = nivelLic(CFG.licenciaObjetivo);
    const lista = [];
    for (let p = 1; p <= 10; p++) {
      const doc = await cargarDoc(`index.php?a=employees&ptruckers=${p}`);
      const filas = [...doc.querySelectorAll('tr[onclick*="employees_select&e="]')].filter((r) => /Camionero \d/.test(r.textContent));
      const nuevos = filas.map((r) => ({ id: (r.getAttribute('onclick').match(/e=(\d+)/) || [])[1], lic: (r.textContent.replace(/\s+/g, ' ').match(/\d+% (\S+)/) || [])[1] }))
        .filter((x) => x.id && !lista.some((y) => y.id === x.id));
      if (!nuevos.length) break;
      lista.push(...nuevos);
    }
    const faltan = lista.filter((x) => nivelLic(x.lic) < objetivo);
    let hechas = 0, camioneros = 0, fallo = null;
    for (const x of faltan) {
      let ok = true;
      for (let paso = nivelLic(x.lic); paso < objetivo; paso++) {
        aviso(`🎓 Licencias: camionero ${camioneros + 1}/${faltan.length} · ${hechas} sacadas…`);
        const txt = await peticion('ajax/employees_upgrade.php', {
          method: 'POST',
          headers: { ...AJAX, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
          body: new URLSearchParams({ employee: x.id }).toString(),
        }, { accion: true });
        apuntarRespuesta('employees_upgrade', txt);
        let r = null; try { r = JSON.parse(txt); } catch (e) { /* no es JSON */ }
        if (r?.error === 'ERROR_LICENSE_UPGRADED') { hechas++; continue; }
        fallo = (r?.fullerror || textoRespuesta(txt) || 'el juego no la dio').replace(/<[^>]+>/g, '');
        ok = false;
        break;
      }
      if (ok) camioneros++;
      else break;
    }
    store.set('licencias.cola', null);
    return { hechas, camioneros, total: faltan.length, fallo };
  }

  function mejorarLicencias() {
    const actual = new URLSearchParams(location.search).get('e');
    const filas = [...document.querySelectorAll('tr')].filter((r) => /Transporte /.test(r.textContent));
    const hecho = (r) => /Hecho/.test(r.textContent);
    const objetivo = nivelLic(CFG.licenciaObjetivo);
    const filaObjetivo = filas.find((r) => nivelLic(r.textContent) === objetivo && /Transporte/.test(r.textContent));
    const yaLlega = filaObjetivo && hecho(filaObjetivo);
    const boton = [...document.querySelectorAll('button[onclick^="employeesupgrade("]')].find((b) => b.offsetParent && !b.disabled);
    const siguienteLic = boton ? boton.closest('tr')?.textContent.replace(/\s+/g, ' ').trim().split(' Nivel')[0] : '';
    if (yaLlega) quitarDeCola(actual);
    const info = nota(`Objetivo: <b>${CFG.licenciaObjetivo}</b> · ${yaLlega ? 'este camionero ya la tiene ✓' : `siguiente: ${siguienteLic || '—'}`}` +
      `<br><b>Espacio</b>: ${yaLlega ? 'ir al siguiente camionero' : 'sacar esa licencia'} · <b>N</b> siguiente camionero`);
    camionerosSinLicencia().then((cola) => { info.innerHTML += `<br>Faltan: ${cola.filter((x) => x !== actual || !yaLlega).length}`; }).catch(() => {});
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!yaLlega && boton) { refrescarTrasAjax(); boton.click(); }
        else irSiguienteCamionero(actual, info);
      } else if (k === 'n') { e.preventDefault(); irSiguienteCamionero(actual, info); }
    });
  }

  // ===== 8.2 Traslados: Espacio traslada al destino sugerido y pasa al siguiente parado =====
  function mejorarTraslado() {
    const actual = new URLSearchParams(location.search).get('e');
    const guardada = store.get('trasladoCola', null);
    // Formato antiguo { ids, destino } → { items: [{ e, destino }] }
    const cola = guardada && !guardada.items && guardada.ids ? { items: guardada.ids.map((e) => ({ e, destino: guardada.destino })) } : guardada;
    const sel = document.getElementById('cityid');
    const form = document.getElementById('transferemployee');
    if (!sel || !form) return;
    const destino = cola?.items?.find((i) => i.e === actual)?.destino || cola?.items?.[0]?.destino;
    const opcion = destino && [...sel.options].find((o) => o.text.trim() === destino);
    if (opcion) { sel.value = opcion.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    const resto = (cola?.items || []).filter((x) => x.e !== actual);
    const info = nota((destino ? `Destino: <b>${destino}</b>` : 'Elige destino') +
      (cola ? ` · quedan ${resto.length} después de este` : '') +
      '<br><b>Espacio</b>: trasladar y pasar al siguiente · <b>N</b>: saltar este');
    const siguiente = () => {
      store.set('trasladoCola', cola ? { items: resto } : null);
      if (resto.length) location.href = `index.php?a=employees_transfer&e=${resto[0].e}`;
      else { info.innerHTML = '<span class="lth-ok">No quedan parados por trasladar ✓</span>'; store.set('flota.cache', null); }
    };
    let enviado = false;
    if (W.jQuery) W.jQuery(W.document).on('ajaxComplete', (ev, xhr, aj) => {
      if (enviado && /employees_transfer/.test(aj?.url || '')) setTimeout(siguiente, 900);
    });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (enviado || !sel.value) return;
        enviado = true;
        form.querySelector('[type=submit]')?.click();
      } else if (e.key.toLowerCase() === 'n') { e.preventDefault(); siguiente(); }
    });
  }

  // ===== 8.3 Jubilaciones: la edad sale en la ficha de cada empleado (la lista no la trae) =====
  // La ficha lo explica: «1 Día = 1 año (Sus empleados se jubilan a la edad de 65 años.)».
  // Se apunta al ver una ficha y con «Revisar edades» (lento, a propósito).
  const DIAS_POR_ANIO = 1;
  const edadHoy = (x) => x.edad + (Date.now() - x.t) / (DIAS_POR_ANIO * 86400000);
  const diasParaJubilar = (x) => (CFG.edadJubilacion - edadHoy(x)) * DIAS_POR_ANIO;
  function apuntarEdad(doc, e) {
    const t = doc.body.textContent.replace(/\s+/g, ' ');
    const edad = num((t.match(/Edad: (\d+) años/) || [])[1]);
    if (!e || !isFinite(edad)) return;
    const nombre = (t.match(/Nombre: (.+?) Cambiar nombre/) || [])[1] || '';
    const jub = num((doc.querySelector('[data-tooltip*="jubilan"]')?.getAttribute('data-tooltip').match(/edad de (\d+)/) || [])[1]);
    if (isFinite(jub) && jub !== CFG.edadJubilacion) store.set('ajustes', { ...store.get('ajustes', {}), edadJubilacion: jub });
    store.set('edades', { ...store.get('edades', {}), [e]: { edad, t: Date.now(), nombre } });
  }
  function panelEdades(datos) {
    const vivos = new Set(datos.personal.map((x) => x.e));
    // Fuera los que ya no están (jubilados o despedidos)
    const conIds = datos.personal.some((x) => x.e); // datos guardados de una versión anterior no traen el id
    const edades = Object.fromEntries(Object.entries(store.get('edades', {})).filter(([e]) => !conIds || vivos.has(e)));
    if (conIds) store.set('edades', edades);
    const lista = Object.entries(edades).filter(([e]) => vivos.has(e)).map(([e, x]) => ({ e, ...x, dias: diasParaJubilar(x) }))
      .sort((a, b) => a.dias - b.dias);
    const sinDato = datos.personal.filter((x) => x.e && !edades[x.e]).length;
    nota(`🎂 Jubilaciones (a los ${CFG.edadJubilacion}):` +
      (lista.length ? '<br>' + lista.slice(0, 5).map((x) => `<span class="${x.dias < 2 ? 'lth-mal' : x.dias < 5 ? '' : 'lth-dim'}">` +
        `${x.nombre || x.e}: ${Math.floor(edadHoy(x))} años → ${x.dias <= 0 ? 'ya' : `en ~${Math.ceil(x.dias)} días`}</span>`).join('<br>') : ' sin datos aún') +
      (sinDato ? `<br><span class="lth-dim">${sinDato} sin edad apuntada</span>` : ''));
    boton(`🎂 Revisar edades (${sinDato || datos.personal.length} fichas, ~${Math.ceil((sinDato || datos.personal.length) * 1.3 / 60)} min)`, async (b) => {
      const pend = datos.personal.filter((x) => x.e && (sinDato ? !edades[x.e] : true));
      for (let i = 0; i < pend.length; i++) {
        b.textContent = `Leyendo edades ${i + 1}/${pend.length}…`;
        try { apuntarEdad(await cargarDoc(`index.php?a=employees_select&e=${pend[i].e}`), pend[i].e); } catch (e) { console.error('[LTH]', e); }
        await espera(1300); // despacio, para no provocar la pantalla de espera
      }
      location.reload();
    }).classList.add('lth-sec');
  }
  // Aviso en cualquier página si alguien se jubila en menos de 2 días (2 años de juego)
  function avisoJubilaciones() {
    const pronto = Object.values(store.get('edades', {})).filter((x) => diasParaJubilar(x) < 2);
    if (pronto.length) nota(`<span class="lth-mal">🎂 ${pronto.length} empleado(s) se jubilan en menos de 2 días</span> <span class="lth-dim">(mira Empleados)</span>`);
  }


  // ===== 8.4 Contratar en serie: Espacio contrata uno (tipo y ciudad recordados), con objetivo y licencias después =====
  // Página «Contratar» de cada bloque: index.php?a=employees_hire&type=1 (camioneros) o type=2 (almacén).
  // No hay candidatos que elegir: se elige el tipo (precio/salario), la ciudad y «Contratar» da de alta a uno.
  const CONTRATAR = {
    1: { form: 'truckers', radio: 'idt', ciudad: 'city-trucker', rol: 'Camionero', nombre: 'camioneros' },
    2: { form: 'whemployees', radio: 'idwhe', ciudad: 'city-whe', rol: 'Empleado', nombre: 'mozos de almacén' },
    // Sin ciudad: trabajan desde la sede
    3: { form: 'accountants', radio: 'idac', nombre: 'contables' },
    4: { form: 'managers', radio: 'idmgr', nombre: 'gerentes' },
    5: { form: 'hrmanagers', radio: 'idhrmgr', nombre: 'gerentes de recursos humanos' },
    6: { form: 'techmanagers', radio: 'idtmgr', nombre: 'gerentes técnicos' },
  };
  // Ciudad donde está la flota (la más repetida en el garaje), para contratar allí
  function ciudadDeLaFlota() {
    const cs = (store.get('flota.cache', null)?.camiones || []).filter((c) => c.loc && c.loc !== 'En camino');
    const cuenta = {};
    cs.forEach((c) => { cuenta[c.loc] = (cuenta[c.loc] || 0) + 1; });
    return Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }
  function mejorarContratar() {
    const tipo = +(new URLSearchParams(location.search).get('type') || 1);
    const conf = CONTRATAR[tipo];
    if (!conf || !document.getElementById(conf.form)) return;
    // Tras contratar, el juego vuelve a pedir la página (reloadPage) y sustituye el formulario: aquí no hace falta,
    // y así se conservan tipo y ciudad elegidos. Por si acaso, todo se busca de nuevo cada vez.
    if (typeof W.reloadPage === 'function') W.reloadPage = (cb) => { if (typeof cb === 'function') cb(); };
    const formulario = () => document.getElementById(conf.form);
    const todosRadios = () => [...(formulario()?.querySelectorAll(`input[name="${conf.radio}"]`) || [])];
    const selector = () => (conf.ciudad ? formulario()?.querySelector(`select[name="${conf.ciudad}"]`) : null);
    // Tipo: el que elegiste la última vez; si no, del que más tienes y que no esté al límite («2 / 2»)
    const filaDe = (r) => r.closest('tr');
    const cantidad = (r) => (filaDe(r).textContent.replace(/\s+/g, ' ').match(/(\d+) ?\/ ?(\d+|∞)/) || []);
    const elegirTipo = () => {
      const radios = todosRadios();
      const guardado = store.get('contratar.tipo' + tipo, null);
      let r = radios.find((x) => x.value === guardado && !x.disabled);
      if (!r) r = radios.filter((x) => { const c = cantidad(x); return !x.disabled && !(c[2] && c[2] !== '∞' && +c[1] >= +c[2]); })
        .sort((a, b) => (+cantidad(b)[1] || 0) - (+cantidad(a)[1] || 0))[0];
      if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      radios.forEach((x) => { filaDe(x).style.outline = x.checked ? '3px solid #3b82f6' : ''; filaDe(x).style.outlineOffset = '-3px'; });
      return r;
    };
    // Ciudad: la que elegiste a mano en la última media hora; si no, donde faltan (más camiones que camioneros
    // o mozos); si no falta en ningún sitio, la sede (la opción que el juego marca «(Sede)»)
    let faltaEn = null;
    const manual = () => { const m = store.get('contratar.ciudadManual', null); return m && Date.now() - m.t < 30 * 60 * 1000 ? m.ciudad : null; };
    const elegirCiudad = () => {
      const sel = selector();
      const quiero = manual() || faltaEn?.ciudad;
      const o = sel && (quiero ? [...sel.options].find((x) => x.text.replace(/\s*\(Sede\)/, '').trim() === quiero)
        : [...sel.options].find((x) => /\(Sede\)/.test(x.text)));
      if (o && sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      return sel ? sel.options[sel.selectedIndex]?.text : '';
    };
    // Lo que cambies a mano se recuerda (delegado en el documento: sirve aunque el juego redibuje el formulario)
    document.addEventListener('change', (e) => {
      if (!e.isTrusted) return;
      if (e.target.name === conf.radio && e.target.checked) { store.set('contratar.tipo' + tipo, e.target.value); elegirTipo(); }
      if (e.target.name === conf.ciudad) store.set('contratar.ciudadManual', { t: Date.now(), ciudad: e.target.options[e.target.selectedIndex].text.replace(/\s*\(Sede\)/, '').trim() });
    }, true);
    const obj = store.get('contratar.objetivo', null);
    const objetivo = obj && obj.tipo === tipo && Date.now() - obj.t < 60 * 60 * 1000 ? obj : null;
    let hechos = objetivo ? objetivo.hechos || 0 : 0;
    const info = nota('');
    // Plan por ciudades: cuántos hacen falta en cada una (camiones sin su camionero o mozo + los que se jubilan en
    // 3 días allí). Espacio los contrata TODOS del tirón, cada uno en su ciudad, y (camioneros) les sube las
    // licencias después. U contrata uno solo en la ciudad elegida, como antes
    let plan = null; // [[ciudad, n], …]
    const cajaPlan = nota('');
    const precioUno = () => num((filaDe(todosRadios().find((x) => x.checked) || todosRadios()[0] || document.body)?.textContent.match(/€ ?([\d.]+)/) || [])[1]);
    const pintarPlan = () => {
      if (!conf.ciudad) { cajaPlan.innerHTML = ''; return; }
      if (!plan) { cajaPlan.innerHTML = '<span class="lth-dim">Plan por ciudades: calculando…</span>'; return; }
      const total = plan.reduce((a, [, n]) => a + n, 0);
      if (!total) { cajaPlan.innerHTML = `<span class="lth-ok">No falta ningún ${conf.rol === 'Camionero' ? 'camionero' : 'mozo'} en ninguna ciudad ✓</span>`; return; }
      const pu = precioUno();
      cajaPlan.innerHTML = `📋 <b>Plan</b>: ${plan.map(([c, n]) => `${c} <b>${n}</b>`).join(' · ')} · total <b>${total}</b>` +
        (isFinite(pu) ? ` · ~${fmt(pu * total)} €` : '') +
        `<br><b>Espacio</b>: contratarlos todos, cada uno en su ciudad${tipo === 1 ? ` y subirles la licencia ${CFG.licenciaObjetivo}` : ''}` +
        '<br><span class="lth-dim">U: contratar solo uno en la ciudad elegida abajo</span>';
    };
    const opcionCiudad = (nombre) => [...(selector()?.options || [])].find((o) => normCiudad(o.text.replace(/\s*\(Sede\)/, '')) === normCiudad(nombre));
    async function contratarPlan() {
      const f = formulario();
      if (!f || !todosRadios().some((x) => x.checked)) { cartel('Elige primero el tipo de empleado', COLOR_EXTRA.mal, 3000); return; }
      const base = new URLSearchParams(new FormData(f));
      let n = 0, fallo = null;
      const total = plan.reduce((a, [, k]) => a + k, 0);
      fuera: for (const [ciudad, k] of plan) {
        const o = opcionCiudad(ciudad);
        if (!o) { fallo = `no encuentro ${ciudad} en la lista de ciudades`; continue; }
        for (let i = 0; i < k; i++) {
          cartel(`👷 Contratando ${n + 1}/${total} · ${ciudad}…`, COLOR_EXTRA.coger, 0);
          base.set(conf.ciudad, o.value);
          const txt = await peticion('ajax/employees_hire.php', {
            method: 'POST',
            headers: { ...AJAX, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: base.toString(),
          }, { accion: true });
          apuntarRespuesta('employees_hire', txt);
          // La respuesta es el HTML que el juego pinta en su aviso: mal solo si trae un aviso de error
          const mal = /setItem\(\s*["'](Error|Warning)["']|alert-(danger|warning)|toastr\.(error|warning)/i.test(txt) && !/setItem\(\s*["']Success["']/.test(txt);
          if (mal) { fallo = `${ciudad}: ${textoRespuesta(txt) || 'el juego no lo aceptó'}`; break fuera; }
          n++;
        }
      }
      store.set('flota.cache', null);
      store.set('contratar.plan', null);
      store.set('contratar.objetivo', null);
      let lic = null;
      if (tipo === 1 && n) {
        cartel(`👷 ${n} contratado(s) · subiendo licencias…`, COLOR_EXTRA.coger, 0);
        lic = await subirLicenciasEnLote((t) => cartel(t, COLOR_EXTRA.coger, 0));
      }
      const txtLic = lic ? ` · licencias: ${lic.hechas} sacadas (${lic.camioneros}/${lic.total} camioneros al objetivo)${lic.fallo ? ` · parado: ${lic.fallo}` : ''}` : '';
      cartel(`${fallo ? '⚠' : '✓'} ${n} de ${total} contratados${txtLic}${fallo ? ` · ${fallo}` : ''}`, fallo || lic?.fallo ? COLOR_EXTRA.mal : COLOR_EXTRA.ok, 8000);
      cajaPlan.innerHTML = `${fallo ? '⚠' : '✓'} Contratados <b>${n}</b> de ${total}${txtLic}${fallo ? `<br><span class="lth-mal">${fallo}</span>` : ''}`;
      plan = [];
    }
    const pintar = () => {
      const ciudad = elegirCiudad(); // primero la ciudad: al cambiarla, el juego vuelve a marcar el primer tipo
      const r = elegirTipo();
      const fila = r ? filaDe(r).textContent.replace(/\s+/g, ' ') : '';
      const precio = (fila.match(/€ ?([\d.]+)/) || [])[1];
      const falta = objetivo ? Math.max(0, objetivo.n - hechos) : null;
      info.innerHTML = `👷 Contratar <b>${conf.nombre}</b> · ${precio ? `${precio} € cada uno` : 'elige tipo'}` + (conf.ciudad ? ` · en <b>${ciudad || '?'}</b>` : '') +
        (conf.ciudad && !manual() && faltaEn ? `<br><span class="lth-dim">${faltaEn.texto}</span>` : '') +
        (conf.ciudad && manual() ? '<br><span class="lth-dim">ciudad elegida a mano (se olvida en 30 min)</span>' : '') +
        (objetivo ? `<br>Objetivo: ${objetivo.n} · contratados ${hechos}` + (falta ? ` · faltan <b>${falta}</b>` : ' <span class="lth-ok">✓</span>') : `<br><span class="lth-dim">contratados ahora: ${hechos}</span>`) +
        (falta === 0
          ? (tipo === 1 ? `<br><b>Espacio</b>: subir la licencia ${CFG.licenciaObjetivo} a los nuevos` : '<br><span class="lth-ok">Listo ✓</span>')
          : `<br><b>${conf.ciudad && plan?.some(([, n]) => n > 0) ? 'U' : 'Espacio'}</b>: contratar uno · ${conf.ciudad ? 'tipo y ciudad se recuerdan' : 'el tipo se recuerda'} (cámbialo con el ratón)`);
    };
    let enviando = false;
    if (W.jQuery) W.jQuery(W.document).on('ajaxComplete', () => {
      if (!enviando) return;
      enviando = false;
      hechos++;
      if (objetivo) store.set('contratar.objetivo', { ...objetivo, hechos });
      store.set('flota.cache', null); store.set('licencias.cola', null);
      setTimeout(pintar, 300);
    });
    document.addEventListener('keydown', (e) => {
      if ((e.code !== 'Space' && e.key.toLowerCase() !== 'u') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
      e.preventDefault();
      // Espacio con plan: todos del tirón (U siempre contrata uno solo, como antes)
      if (e.code === 'Space' && conf.ciudad && plan && plan.some(([, n]) => n > 0)) {
        if (enviando) return;
        enviando = true;
        contratarPlan().finally(() => { enviando = false; });
        return;
      }
      if (objetivo && hechos >= objetivo.n) {
        store.set('contratar.objetivo', null);
        if (tipo === 1) { store.set('licencias.cola', null); irSiguienteCamionero(null, info); }
        return;
      }
      if (enviando || !todosRadios().some((x) => x.checked)) return;
      enviando = true;
      setTimeout(() => { enviando = false; }, 8000); // por si el juego no responde
      formulario()?.querySelector('[type=submit], button')?.click();
    });
    pintar();
    // Dónde falta gente de este puesto (camiones aparcados o llegando sin su camionero/mozo)
    if (conf.ciudad) {
      pintarPlan();
      datosFlota(true).then((d) => {
        const b = balancePorCiudad(d);
        const necesita = {};
        Object.entries(b).forEach(([x, v]) => {
          const tiene = conf.rol === 'Camionero' ? v.camioneros : v.mozos + v.llegan;
          const n = v.aqui + v.llegan - tiene;
          if (n > 0) necesita[x] = n;
        });
        // + los que se jubilan en los próximos 3 días, en la ciudad donde están
        const dondeEsta = Object.fromEntries(d.personal.map((p) => [p.e, p.loc]));
        const patron = conf.rol === 'Camionero' ? /^Camionero/ : /^Empleado/;
        Object.entries(store.get('edades', {})).forEach(([e, x]) => {
          if (patron.test(x.nombre || '') && diasParaJubilar(x) < 3 && dondeEsta[e] && dondeEsta[e] !== 'En camino') necesita[dondeEsta[e]] = (necesita[dondeEsta[e]] || 0) + 1;
        });
        // Un plan guardado (desde el aviso de jubilaciones) manda si es reciente
        const guardado = store.get('contratar.plan', null);
        plan = guardado && guardado.tipo === tipo && Date.now() - guardado.t < 60 * 60 * 1000 ? guardado.ciudades
          : Object.entries(necesita).sort((p, q) => q[1] - p[1]);
        const faltas = Object.entries(necesita).sort((p, q) => q[1] - p[1]);
        if (faltas.length) faltaEn = { ciudad: faltas[0][0], texto: `faltan en: ${faltas.map(([x, n]) => `${x} ${n}`).join(', ')}` };
        pintarPlan();
        pintar();
      }).catch(() => { plan = []; pintarPlan(); });
    }
    setTimeout(pintar, 600); // por si el juego redibuja la tabla tras elegir la ciudad
  }
  // Empleados: quién se jubila pronto por puesto, con botón para contratar sus reemplazos
  function planReemplazos() {
    const proximos = Object.values(store.get('edades', {})).filter((x) => diasParaJubilar(x) < 3);
    if (!proximos.length) return;
    const cam = proximos.filter((x) => /^Camionero/.test(x.nombre)).length;
    const moz = proximos.filter((x) => /^Empleado/.test(x.nombre)).length;
    nota(`👷 Se jubilan en los próximos 3 días: <b>${cam}</b> camionero(s) y <b>${moz}</b> mozo(s) de almacén` +
      '<br><span class="lth-dim">Contrátalos antes: así no te quedas corto cuando se vayan todos a la vez</span>');
    // La página de contratar calcula el plan por ciudades (faltas + jubilaciones de cada sitio) y Espacio los
    // contrata todos de golpe
    if (cam) boton(`Contratar ${cam} camionero(s) (cada uno en su ciudad)`, () => { store.set('contratar.plan', null); location.href = 'index.php?a=employees_hire&type=1'; });
    if (moz) boton(`Contratar ${moz} mozo(s) de almacén (cada uno en su ciudad)`, () => { store.set('contratar.plan', null); location.href = 'index.php?a=employees_hire&type=2'; });
  }

  // ##################### 9. EMPRESA: contratos, edificios, inicio #####################

  // ===== 9.1 Contratos y servicios públicos: marcar la mejor oferta =====
  // Compara el coste por unidad y hora (técnico, kWh o m³); a igual precio gana la más larga.
  function marcarOfertas() {
    const clave = 'oferta.' + pagina;
    const firmaFila = (r) => [...r.cells].map((c) => [...c.childNodes].filter((n) => !n.classList?.contains('lth-ratio'))
      .map((n) => n.textContent).join('').trim().replace(/\s+/g, ' ')).join('|');
    const radios = () => [...document.querySelectorAll('form input[type=radio][name="id"]')];
    // Pinta (y vuelve a pintar si el juego redibuja algo): verde la mejor por unidad y hora de cada tipo
    function pintar() {
      document.querySelectorAll('table').forEach((tb) => {
        const filas = [...tb.rows].filter((r) => r.querySelector('input[type=radio]')).map((r) => {
          const txt = firmaFila(r);
          const coste = num((txt.match(/€ ?([\d.,]+) ?\/ ?hora/) || [])[1]);
          const cant = txt.match(/([\d.,]+) (Técnicos|kWh|m3)/);
          const horas = num((txt.match(/(\d+) Horas/) || [])[1]);
          const unidad = cant ? cant[2] : '?';
          const celdaCoste = [...r.cells].find((c) => /\/ ?hora/.test(c.textContent));
          return { r, unidad, ratio: coste / (cant ? num(cant[1]) : NaN), horas, celdaCoste };
        }).filter((f) => isFinite(f.ratio));
        const grupos = {};
        filas.forEach((f) => { (grupos[f.unidad] = grupos[f.unidad] || []).push(f); });
        Object.values(grupos).forEach((g) => {
          g.sort((a, b) => a.ratio - b.ratio || b.horas - a.horas);
          g.forEach((f, i) => {
            const fondo = i === 0 ? 'rgb(187, 247, 208)' : i === 1 ? 'rgb(240, 253, 244)' : '';
            if (f.r.style.backgroundColor !== fondo) f.r.style.backgroundColor = fondo;
            if (f.celdaCoste && !f.celdaCoste.querySelector('.lth-ratio')) {
              const d = document.createElement('div');
              d.className = 'lth-ratio';
              d.style.cssText = 'font-size:11px;color:#16a34a;white-space:nowrap';
              d.textContent = `${f.ratio.toLocaleString('es-ES', { maximumFractionDigits: 3 })} €/${f.unidad === 'Técnicos' ? 'técnico' : f.unidad}·h`;
              f.celdaCoste.appendChild(d);
            }
          });
        });
        // Recuadro azul en la opción marcada
        radios().forEach((x) => {
          const r = x.closest('tr'); if (!r) return;
          const o = x.checked ? '3px solid #3b82f6' : '';
          if (r.style.outline !== o) { r.style.outline = o; r.style.outlineOffset = '-3px'; }
        });
      });
    }
    // Recuerda la opción elegida y la vuelve a marcar al recargar (tras «Aceptar contrato»)
    function recordar(x) {
      store.set(clave, { valor: x.value, firma: firmaFila(x.closest('tr')) });
      pintar();
    }
    function restaurar() {
      const g = store.get(clave, null);
      if (!g) return;
      const x = radios().find((y) => firmaFila(y.closest('tr')) === g.firma) || radios().find((y) => y.value === g.valor);
      if (x && !x.checked) { radios().forEach((y) => { y.checked = y === x; }); x.closest('tr').scrollIntoView({ block: 'center' }); }
    }
    document.addEventListener('change', (e) => { if (e.target.matches?.('input[type=radio][name="id"]')) recordar(e.target); }, true);
    document.addEventListener('click', (e) => {
      const r = e.target.closest?.('tr'); const x = r && r.querySelector('input[type=radio][name="id"]');
      if (x) setTimeout(() => recordar(x), 0);
    }, true);
    // Espacio/Enter = Aceptar contrato con la opción marcada · ↑↓ = cambiar de opción
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'radio') return;
      const rs = radios(); const i = rs.findIndex((x) => x.checked);
      if (e.key === ' ' || e.key === 'Enter') {
        const b = document.querySelector('#accept');
        if (b && i >= 0) { e.preventDefault(); b.click(); }
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const x = rs[Math.max(0, Math.min(rs.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
        if (x) { x.checked = true; recordar(x); x.closest('tr').scrollIntoView({ block: 'nearest' }); }
      }
    }, true);
    restaurar();
    pintar();
    // El juego acepta el contrato en segundo plano (AJAX), refresca la tabla y desmarca la opción:
    // al terminar cada petición se vuelve a marcar la recordada (y por si el navegador repone el formulario al cargar)
    const reponer = () => { restaurar(); pintar(); guardarContratos(); };
    if (W.jQuery) W.jQuery(W.document).on('ajaxComplete', () => { setTimeout(reponer, 50); setTimeout(reponer, 400); });
    window.addEventListener('load', () => setTimeout(reponer, 50));
    new MutationObserver(() => pintar()).observe(document.body, { childList: true, subtree: true });
    nota('Verde: la más barata por unidad y hora de cada tipo (a igualdad, la más larga)' +
      '<br><b>Espacio</b> acepta la opción marcada (se recuerda) · <b>↑↓</b> cambia de opción');
  }

  // ===== 9.2 Edificios: lo que cuesta un camión más =====
  // Lee el precio del siguiente nivel de garaje y almacén y le suma cabina, remolque, accesorios y personal.
  function costeAmpliar() {
    const t = document.body.innerText;
    const edificio = (nombre) => {
      const i = t.indexOf(nombre + ' Nivel');
      if (i < 0) return null;
      const seg = t.slice(i, i + 500);
      const nivel = num((seg.match(/Nivel (\d+)/) || [])[1]);
      const m = seg.match(/Dinero\s*\+\s*€\s*([\d.]+)\s*-\s*[−-]\s*€\s*([\d.]+)/);
      return m ? { nivel, devuelve: num(m[1]), cuesta: num(m[2]) } : null;
    };
    const garaje = edificio('Garaje');
    const almacen = edificio('Almacén');
    if (!garaje || !almacen) return;
    const objetivo = nivelLic(CFG.licenciaObjetivo);
    const licencias = Object.values(REMOLQUES).filter((r, i) => i > 0 && i <= objetivo).reduce((a, r) => a + r.licencia, 0);
    const partes = [
      [`Garaje nivel ${garaje.nivel + 1}`, garaje.cuesta],
      [`Almacén nivel ${almacen.nivel + 1}`, almacen.cuesta],
      [`Cabina ${AJ.cabina}`, CAB.precio],
      [AJ.remolque, REM.precio],
      ['Navegación + bloqueo', CFG.accesorios],
      ['Empleado de almacén + gerente', 2 * CFG.empleado],
    ];
    const conCamionero = CFG.empleado + licencias;
    const total = partes.reduce((a, [, v]) => a + v, 0);
    // Lo que deja al día un camión con el remolque estándar (vehículos nuevos)
    const km = CFG.kmViajeTipico;
    const costeKm = CFG.combustibleEurL / CAB.kmPorLitro + CFG.mantBaseKm + CFG.camioneroEurKm;
    const netoViaje = REM.pagoFijo + REM.pagoKm * km - km * costeKm - CFG.fijoPorViaje;
    const fijoDia = CFG.seguroDia + CAB.depDia + REM.precio * REM.depPct;
    const netoDia = AJ.viajesPorDia * netoViaje - fijoDia;
    nota(`<b>Un camión más (${AJ.cabina} + ${AJ.remolque})</b><br>` +
      partes.map(([k, v]) => `${k}: ${fmt(v)} €`).join('<br>') +
      `<br><b>Total: ${fmt(total)} €</b> con un camionero que ya tengas` +
      `<br>Con camionero nuevo y licencias hasta ${CFG.licenciaObjetivo}: ${fmt(total + conCamionero)} €` +
      `<br>Gastos fijos: ${fmt(fijoDia)} €/día (seguro y depreciación)` +
      `<br>Neto estimado: ~${fmt(netoDia)} €/día con ${AJ.viajesPorDia} viajes de ${km} km → ~${fmt(total / netoDia)} días para recuperarlo` +
      `<br><span style="color:#9ca3af">Solo compensa si los camiones no te están esperando a ti</span>`);
  }

  // ===== 9.3 Inicio: historial diario de la empresa =====
  function registrarInicio() {
    const t = document.body.textContent.replace(/\s+/g, ' ');
    const dato = (etiqueta) => num((t.match(new RegExp('€ ?([\\d.]+) ' + etiqueta)) || [])[1]);
    const fila = {
      fecha: hoy(),
      hora: new Date().toTimeString().slice(0, 5),
      liquido: dato('Cuenta de pago'),
      ahorros: dato('Cuenta de ahorros'),
      activos: dato('Activos'),
      ganancias_hoy: dato('Ganancias'),
    };
    const temp = (t.match(/(Primavera|Verano|Otoño|Invierno) Temporada actual/) || [])[1];
    if (temp) store.set('temporada', temp);
    if (!isFinite(fila.liquido)) return;
    const hist = store.get('historial', []).filter((h) => h.fecha !== fila.fecha);
    hist.push(fila);
    store.set('historial', hist.slice(-120));
    // Evolución: patrimonio (líquido + ahorros + activos) de los últimos 14 días y lo que cambió cada día
    const total = (h) => (h.liquido || 0) + (h.ahorros || 0) + (h.activos || 0);
    const ult = hist.slice(-14);
    if (ult.length >= 2) {
      const vals = ult.map(total);
      const min = Math.min(...vals), max = Math.max(...vals), ancho = 270, alto = 46;
      const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * ancho},${alto - 4 - ((v - min) / ((max - min) || 1)) * (alto - 8)}`).join(' ');
      const filas = ult.slice(-7).reverse().map((h, i, arr) => {
        const prev = hist[hist.indexOf(h) - 1];
        const dif = prev ? total(h) - total(prev) : NaN;
        return `${h.fecha.slice(5)} · ${(total(h) / 1e6).toFixed(2).replace('.', ',')} M€` +
          (isFinite(dif) ? ` <span class="${dif >= 0 ? 'lth-ok' : 'lth-mal'}">${dif >= 0 ? '+' : ''}${fmt(dif)} €</span>` : '');
      });
      nota(`Patrimonio (líquido + ahorros + activos)<br><span class="lth-cifra">${(total(fila) / 1e6).toFixed(2).replace('.', ',')} M€</span>` +
        `<svg width="${ancho}" height="${alto}" style="display:block;margin:4px 0"><polyline points="${pts}" fill="none" stroke="#4ade80" stroke-width="2"/></svg>` +
        `<span class="lth-dim">${filas.join('<br>')}</span>`);
    }
    boton(`Copiar historial (${hist.length} días)`, () => {
      const cols = Object.keys(fila);
      copiar([cols.join(';'), ...store.get('historial', []).map((h) => cols.map((k) => h[k] ?? '').join(';'))].join('\n'),
        `historial_${hoy()}.csv`);
    });
  }


  // ===== 9.4 Inicio: resumen del día y cuántos camiones puedes comprar =====
  // Refinerías para el resumen: cuántas faltan por rellenar de crudo y cuántas tienen combustible que cabe en su estación
  async function resumenCorporacion() {
    const c = store.get('resumenCorp', null);
    if (c && Date.now() - c.t < 10 * 60 * 1000) return c;
    const est = leerCombustibleCorp(await cargarDoc('index.php?a=concernbuildings&t=concernfuelstations'));
    const ref = await cargarDoc(URL_REFINERIAS);
    const tb = [...ref.querySelectorAll('table')].find((t) => /Petróleo crudo/.test(t.textContent));
    let porRellenar = 0, paraLlevar = 0;
    [...(tb?.rows || [])].slice(1).forEach((r) => {
      const pais = (r.cells[0]?.textContent.replace(/\s+/g, ' ').trim().match(/^(.+?)\s*\(/) || [])[1]?.trim();
      const [crudo, fuel] = barras(r.innerHTML);
      if (crudo && crudo.litros < crudo.max * 0.9) porRellenar++;
      if (fuel && fuel.litros >= fuel.max && est[pais] && est[pais].hueco >= fuel.litros) paraLlevar++;
    });
    const bajas = Object.entries(est).filter(([, v]) => (v.litros + v.enCamino) / v.max < 0.25).map(([p]) => p);
    const nuevo = { t: Date.now(), porRellenar, paraLlevar, bajas };
    store.set('resumenCorp', nuevo);
    store.set('corpFuel', { t: Date.now(), paises: est });
    return nuevo;
  }
  async function resumenDelDia() {
    const caja = nota('📋 Resumen del día: leyendo…');
    const ok = (t) => `<span class="lth-ok">✓</span> ${t}`;
    const mal = (t, url) => `<span class="lth-mal">⚠</span> ${url ? `<a href="${url}" style="color:#fca5a5">${t}</a>` : t}`;
    const lineas = [];
    // Contratos (técnico obligatorio para que el técnico jefe repare)
    const c = store.get('contratos', {});
    const vivo = (t) => (c[t]?.fines || []).some((f) => f > Date.now());
    if (!c['Técnicos']) lineas.push('<span class="lth-dim">· Técnico: entra una vez en Contratos</span>');
    else lineas.push(vivo('Técnicos') ? ok('Técnico contratado') : mal('Sin técnico: el jefe no repara', 'index.php?a=contracts'));
    if (c.Electricidad || c.Agua) {
      const faltan = ['Electricidad', 'Agua'].filter((t) => c[t] && !vivo(t));
      lineas.push(faltan.length ? mal(`Sin ${faltan.join(' ni ').toLowerCase()}`, 'index.php?a=utilities') : ok('Luz y agua'));
    }
    // Jubilaciones
    const pronto = Object.values(store.get('edades', {})).filter((x) => diasParaJubilar(x) < 2).length;
    if (Object.keys(store.get('edades', {})).length) lineas.push(pronto ? mal(`${pronto} se jubilan en menos de 2 días`, 'index.php?a=employees') : ok('Sin jubilaciones próximas'));
    // Licencias
    const lic = store.get('licencias.cola', null);
    if (lic) lineas.push(lic.ids.length ? mal(`${lic.ids.length} camionero(s) sin licencia ${CFG.licenciaObjetivo}`, 'index.php?a=employees') : ok(`Licencias ${CFG.licenciaObjetivo}`));
    // Neumáticos y temporada
    const temp = store.get('temporada', '');
    const gastados = Object.values(store.get('neumaticos', {})).filter((v) => v.pct < 20).length;
    if (temp) {
      const toca = tipoNeumaticoQueToca();
      lineas.push((gastados ? mal(`${gastados} camión(es) con neumáticos bajo el 20 %`, 'index.php?a=garage') : ok('Neumáticos')) +
        ` <span class="lth-dim">(${temp} → ${SIGUIENTE_TEMP[temp]}: toca ${toca})</span>`);
    }
    caja.innerHTML = '📋 <b>Resumen del día</b><br>' + lineas.join('<br>') + '<br><span class="lth-dim">Corporación: leyendo…</span>';
    try {
      const r = await resumenCorporacion();
      lineas.push(r.porRellenar ? mal(`${r.porRellenar} refinería(s) por rellenar de crudo`, 'index.php?a=concernoilrefineries_fill') : ok('Refinerías con crudo'));
      lineas.push(r.paraLlevar ? mal(`${r.paraLlevar} refinería(s) listas para llevar a su estación`, URL_REFINERIAS) : ok('Nada que transportar'));
      if (r.bajas.length) lineas.push(mal(`Estaciones bajo el 25 %: ${r.bajas.slice(0, 4).join(', ')}${r.bajas.length > 4 ? '…' : ''}`, 'index.php?a=concernbuildings&t=concernfuelstations'));
      caja.innerHTML = '📋 <b>Resumen del día</b><br>' + lineas.join('<br>');
    } catch (e) {
      caja.innerHTML = '📋 <b>Resumen del día</b><br>' + lineas.join('<br>') + '<br><span class="lth-dim">No pude leer la corporación</span>';
      console.error('[LTH]', e);
    }
  }
  // Cuántos camiones puedes comprar con el dinero de la cuenta, guardando un colchón de gastos fijos
  async function cuantosCamiones() {
    const t = document.body.textContent.replace(/\s+/g, ' ');
    const liquido = num((t.match(/€ ?([\d.]+) Cuenta de pago/) || [])[1]);
    if (!isFinite(liquido)) return;
    const caja = nota('🚚 Calculando cuántos camiones caben…');
    try {
      const f = await fijosDia().catch(() => null);
      const fijos = f && isFinite(f.seguro) ? -(f.seguro + f.deprec + (f.otro || 0)) : 0;
      const colchon = fijos * (+CFG.colchonDias || 0);
      const ed = await edificios();
      if (!ed.garaje || !ed.almacen) { caja.innerHTML = '<span class="lth-dim">🚚 No pude leer la capacidad de Edificios</span>'; return; }
      const p = planCompra(liquido - colchon, ed);
      caja.innerHTML = `🚚 Con ${fmt(liquido)} € puedes ampliar <b>${p.n}</b> camión(es)` +
        (p.n ? ` <span class="lth-dim">(${fmt(p.gastado)} € en total)</span>` : '') +
        `<br><span class="lth-dim">Garaje ${ed.garaje.usado}/${ed.garaje.cap} plazas` +
        (p.huecosGaraje > 0 ? ` (caben ${p.huecosGaraje} más sin ampliar)` : ' (lleno)') +
        ` · almacén ${ed.almacen.cap} cargas.` +
        ` El siguiente cuesta ${fmt(p.primero)} € (vehículo ${fmt(p.vehiculo)} + edificios).` +
        (p.n ? ` Para ${p.n}: +${p.nivelesG} nivel(es) de garaje y +${p.nivelesA} de almacén.` : '') +
        ` Guardando ${fmt(colchon)} € (${CFG.colchonDias} días de fijos); sin licencias.</span>`;
    } catch (e) { caja.innerHTML = '<span class="lth-dim">🚚 No pude calcularlo (mira la consola)</span>'; console.error('[LTH]', e); }
  }

  // ##################### 10. ARRANQUE #####################

  // El token de las acciones es de la sesión: se coge de la página en cuanto aparezca
  tokenJuego(document);

  // ===== Arranque =====
  try {
    if (continuarTrasVenta()) return;
    panel(); // siempre visible, para tener a mano «⚙ Ajustes»
    mostrarNovedades();
    vigilarLlegadas();
    setTimeout(() => { try { comprobarPagina(); } catch (e) { fallo('esta página', e); } }, 2500);
    if (pagina === 'contracts' || pagina === 'utilities') guardarContratos();
    if (volverARefinerias()) return;
    // Tras pasar por refinerías, rellenar o transportar, el resumen de Inicio se vuelve a leer
    if (/^concernoilrefineries/.test(pagina) || (pagina === 'concernbuildings' && /concernoilrefineries|concernfuelstations/.test(location.search))) store.set('resumenCorp', null);
    avisosContratos();
    if (pagina !== 'employees') avisoJubilaciones();
    if (pagina === 'fuelstation') panelCombustibleCorp();
    if (pagina === 'garage_truck') mejorarFicha('truck');
    else if (pagina === 'garage_truck_wtires') mejorarCambioNeumaticos();
    else if (pagina === 'company_tires') mejorarNeumaticosAlmacen();
    else if (pagina === 'concernprojects_open') mejorarProyecto();
    else if (pagina === 'concernprojects') mejorarProyectosLista();
    else if (pagina === 'garage_trailer') mejorarFicha('trailer');
    else if (pagina === 'trips' || pagina === 'trips_all' || pagina === 'concernfreights') {
      mejorarViajes();
      new MutationObserver(() => mejorarViajes()).observe(document.body, { childList: true, subtree: true });
      selectorModo();
      if (pagina === 'trips') balanceViajes();
      boton('Copiar viajes (CSV)', exportarViajes);
      if (pagina === 'trips_all') resumenPorTipo();
    } else if (pagina === 'warehouse') {
      mejorarAlmacen();
      cronoPanel();
    } else if (pagina === 'freight') {
      mejorarCarga();
      if (store.get('crono', null)) cronoPanel();
    } else if (pagina === 'fuelstation') {
      mejorarEstacion();
    } else if (pagina === 'properties') {
      costeAmpliar();
      edificios();
    } else if (pagina === 'employees_upgrade') {
      mejorarLicencias();
    } else if (pagina === 'employees_hire') {
      mejorarContratar();
    } else if (pagina === 'employees') {
      mejorarEmpleados();
      planReemplazos();
      boton(`Licencias: ir al primer camionero sin ${CFG.licenciaObjetivo}`, async (b) => {
        store.set('licencias.cola', null);
        b.textContent = 'Buscando…';
        await irSiguienteCamionero(null, b);
      });
    } else if (pagina === 'contracts' || pagina === 'utilities') {
      marcarOfertas();
    } else if (pagina === 'truckstore') {
      mejorarTienda('buytruck', 'compraCabina', 'cabina');
    } else if (pagina === 'trailerstore') {
      mejorarTienda('buytrailer', 'compraRemolque', 'remolque');
    } else if (pagina === 'garage') {
      marcarNeumaticosGaraje();
      neumaticosGaraje();
      boton('Exportar flota (CSV)', exportarFlota);
      boton('Montar accesorios: ir al primero que le falte', async (b) => {
        b.textContent = 'Buscando…';
        store.set('ids.truck', null); // relee la lista por si has comprado camiones
        const s = await siguienteConFalta(null);
        if (s) location.href = `index.php?a=garage_truck&t=${s}`;
        else b.textContent = 'Todos tienen los accesorios ✓';
      });
      avisoRenovacion();
    } else if (pagina === 'concernbuildings') {
      // El juego cambia de pestaña (Visión de conjunto, Estaciones, Refinerías) sin recargar: se mira qué tabla hay
      const revisar = () => {
        const ref = [...document.querySelectorAll('table')].find((t) => /Petróleo crudo/.test(t.textContent));
        const est = [...document.querySelectorAll('table')].find((t) => /Combustible \(L\)/.test(t.textContent) && /Precio público/.test(t.textContent));
        if (ref && !ref.dataset.lth) { ref.dataset.lth = '1'; store.set('resumenCorp', null); mejorarRefinerias(); }
        if (est && !est.dataset.lth) { est.dataset.lth = '1'; store.set('resumenCorp', null); mejorarEstacionesCorp(); }
      };
      revisar();
      let espera;
      new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(revisar, 200); })
        .observe(document.querySelector('.page-content') || document.body, { childList: true, subtree: true });
    } else if (pagina === 'shopcompany') {
      mejorarTiendaNeumaticos();
    } else if (pagina === 'concernoilrefineries_fill') {
      mejorarRellenarRefinerias();
    } else if (pagina === 'concernoilrefineries_transportinfo') {
      mejorarTransporteCombustible();
    } else if (pagina === 'employees_transfer') {
      mejorarTraslado();
    } else if (pagina === 'employees_select') {
      apuntarEdad(document, new URLSearchParams(location.search).get('e'));
    } else if (pagina === 'home') {
      resumenDelDia();
      registrarInicio();
      panelFijos();
      cuantosCamiones();
    } else if (pagina === 'finance') {
      panelFijos();
    }
  } catch (e) {
    console.error('[LTH]', e);
    try { fallo('esta página (error del script)', e); } catch (e2) { /* sin panel */ }
  }
})();
