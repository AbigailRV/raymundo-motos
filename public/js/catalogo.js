const porId = id => document.getElementById(id);
const parametros = new URLSearchParams(location.search);
const normal = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const todos = todosLosProductos().map(({marca, producto}) => ({
  marca, producto, turno: marca.productos.indexOf(producto), texto: normal(marca.nombre + ' ' + producto.nombre)
}));
const tope = Math.ceil(Math.max(100,...todos.map(x => x.producto.precio)) / 100) * 100;
const limitar = n => Math.max(0, Math.min(tope, Math.round(n)));
const seleccion = new Set(parametros.getAll('marca').map(id => buscarMarca(id)?.id).filter(Boolean));

const tipos = [...document.querySelectorAll('[data-tipo]')];
const buscador = porId('buscar');
const orden = porId('orden');
const monto = porId('monto');
const precio = porId('precio');
const panel = porId('panel');
const productos = porId('productos');
let tipo = tipos.find(b => b.dataset.tipo === parametros.get('tipo'))?.dataset.tipo || '';
const presupuesto = Number(parametros.get('precio') || tope);
let maximo = Number.isFinite(presupuesto) ? limitar(presupuesto) : tope;
orden.value = parametros.get('orden') || '';
if (!orden.value) orden.selectedIndex = 0;
precio.max = monto.max = tope;
monto.placeholder = 'Sin límite';
porId('tope').textContent = soles(tope);
porId('titulo-filtros').insertAdjacentHTML('afterbegin', icono('filtros'));
porId('lista-marcas').innerHTML = MARCAS.map(m =>
  `<label class="opcion"><input type="checkbox" value="${m.id}">${escapar(m.nombre)}<small></small></label>`
).join('');
const marcas = [...porId('lista-marcas').querySelectorAll('input')];

document.querySelector('.flotante-whatsapp')?.remove();

function mostrarMarca() {
  const marca = seleccion.size === 1 ? buscarMarca([...seleccion][0]) : null;
  const logo = porId('logo-marca');
  logo.hidden = !marca;
  if (marca && logo.getAttribute('src') !== marca.logo) logo.src = marca.logo;
  const titulo = marca ? 'Motos ' + marca.nombre : 'Catálogo de motos';
  porId('titulo').textContent = titulo;
  document.title = titulo + ' | Raymundo Motos';
}

let pendienteUrl;
function guardarUrl() {
  clearTimeout(pendienteUrl);
  const p = new URLSearchParams();
  seleccion.forEach(id => p.append('marca', id));
  if (tipo) p.set('tipo', tipo);
  if (buscador.value.trim()) p.set('q', buscador.value.trim());
  if (maximo < tope) p.set('precio', maximo);
  if (orden.value) p.set('orden', orden.value);
  const url = location.pathname + (p.size ? '?' + p : '');
  if (url !== location.pathname + location.search) history.replaceState(null, '', url);
}

function filtroActivo(texto, quitar, logo) {
  const b = document.createElement('button');
  b.type = 'button';
  if (logo) {
    const imagen = new Image();
    imagen.src = logo;
    imagen.alt = texto;
    b.title = texto;
    b.append(imagen);
  } else {
    b.textContent = texto;
  }
  b.setAttribute('aria-label', 'Quitar ' + texto);
  b.onclick = () => { quitar(); actualizar(); };
  porId('activos').append(b);
}

function actualizar(aplazar = false) {
  const palabras = buscador.value.split(/\s+/).map(normal).filter(Boolean);
  const base = todos.filter(x => (!tipo || tipo === x.producto.tipo) &&
    x.producto.precio <= maximo && palabras.every(p => x.texto.includes(p)));
  const lista = base.filter(x => !seleccion.size || seleccion.has(x.marca.id));
  if (!orden.value) lista.sort((a,b) => a.turno - b.turno ||
    Number(b.producto.colores.length > 1) - Number(a.producto.colores.length > 1));
  if (orden.value === 'menor') lista.sort((a,b) => a.producto.precio - b.producto.precio);
  if (orden.value === 'mayor') lista.sort((a,b) => b.producto.precio - a.producto.precio);
  if (orden.value === 'nombre') lista.sort((a,b) => a.producto.nombre.localeCompare(b.producto.nombre, 'es', {numeric:true}));
  productos.innerHTML = lista.map(tarjetaProducto).join('');
  const cuenta = lista.length + (lista.length === 1 ? ' modelo' : ' modelos');
  porId('resultados').textContent = cuenta;
  porId('sin-resultados').hidden = lista.length > 0;
  porId('ver-modelos').textContent = lista.length ? 'Ver ' + cuenta : 'Sin resultados · Cerrar';
  marcas.forEach(c => {
    c.checked = seleccion.has(c.value);
    const n = base.filter(x => x.marca.id === c.value).length;
    c.nextElementSibling.textContent = n;
    c.disabled = !n && !c.checked;
  });
  tipos.forEach(b => b.setAttribute('aria-pressed', b.dataset.tipo === tipo));
  precio.value = maximo;
  precio.setAttribute('aria-valuetext', soles(maximo));
  if (document.activeElement !== monto) monto.value = maximo === tope ? '' : maximo;
  porId('activos').replaceChildren();
  if (buscador.value.trim()) filtroActivo('“' + buscador.value.trim() + '”', () => buscador.value = '');
  mostrarMarca();
  seleccion.forEach(id => {
    const marca = buscarMarca(id);
    filtroActivo(marca.nombre, () => seleccion.delete(id), seleccion.size > 1 ? marca.logo : null);
  });
  if (maximo < tope) filtroActivo('Hasta ' + soles(maximo), () => maximo = tope);
  const n = seleccion.size + Number(maximo < tope);
  porId('ver-filtros').innerHTML = icono('filtros') + ' Filtros' + (n ? ' (' + n + ')' : '');
  if (aplazar === true) pendienteUrl = setTimeout(guardarUrl, 150);
  else guardarUrl();
}

function filtrarMarcas() {
  const q = normal(porId('buscar-marca').value);
  marcas.forEach(c => c.parentElement.hidden = !normal(buscarMarca(c.value).nombre).includes(q));
  porId('sin-marcas').hidden = marcas.some(c => !c.parentElement.hidden);
}
porId('buscar-marca').oninput = filtrarMarcas;
marcas.forEach(c => c.onchange = () => {
  if (c.checked) seleccion.add(c.value);
  else seleccion.delete(c.value);
  actualizar();
});
tipos.forEach(b => b.onclick = () => { tipo = b.dataset.tipo; actualizar(); });
precio.oninput = () => { maximo = Number(precio.value); actualizar(true); };
precio.onchange = guardarUrl;
monto.oninput = () => { maximo = monto.value === '' ? tope : limitar(monto.valueAsNumber); actualizar(); };
monto.onblur = () => { monto.value = maximo === tope ? '' : maximo; };
orden.onchange = actualizar;
buscador.oninput = () => {
  if (window.scrollY > 0) window.scrollTo({top: 0, behavior: 'instant'});
  actualizar();
};
buscador.form.onsubmit = e => { e.preventDefault(); buscador.blur(); window.scrollTo(0, 0); actualizar(); };
porId('limpiar').onclick = porId('limpiar-2').onclick = () => {
  seleccion.clear();
  tipo = buscador.value = porId('buscar-marca').value = '';
  maximo = tope;
  filtrarMarcas();
  actualizar();
};
porId('ver-filtros').onclick = () => {
  panel.append(porId('filtros'));
  panel.showModal();
  porId('ver-filtros').setAttribute('aria-expanded', 'true');
};
porId('cerrar-filtros').onclick = porId('ver-modelos').onclick = () => panel.close();
panel.onclose = () => {
  porId('lateral').append(porId('filtros'));
  porId('ver-filtros').setAttribute('aria-expanded', 'false');
};
matchMedia('(min-width: 901px)').onchange = e => { if (e.matches) panel.close(); };
actualizar();
