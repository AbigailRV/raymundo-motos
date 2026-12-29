const WHATSAPP = '51900805307';
const CLAVE_CARRITO = 'carrito-raymundo';

const ICONOS = {
  correo: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  carrito: '<path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
  izquierda: '<path d="m15 5-7 7 7 7"/>',
  derecha: '<path d="m9 5 7 7-7 7"/>',
  ubicacion: '<path d="M12 21s-6.5-6.1-6.5-11.2A6.5 6.5 0 0 1 12 3.3a6.5 6.5 0 0 1 6.5 6.5C18.5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.3"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  tarjeta: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
  filtros: '<path d="M4 6h16M7 12h10M10 18h4"/>'
};

const WHATSAPP_SVG = '<svg class="icono" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.1-1.3A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .8.8-2.95-.2-.3a8.2 8.2 0 1 1 6.9 3.78Zm4.5-6.1c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06a6.7 6.7 0 0 1-3.34-2.92c-.25-.43.25-.4.72-1.34.08-.16.04-.3-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.48a.92.92 0 0 0-.66.31 2.8 2.8 0 0 0-.87 2.07 4.86 4.86 0 0 0 1.02 2.58 11.1 11.1 0 0 0 4.25 3.75c1.58.68 2.2.74 2.99.62.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.06-.1-.23-.16-.48-.29Z"/></svg>';

const FACEBOOK_SVG = '<svg class="icono" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.87.25-1.46 1.5-1.46h1.6V4.35A21 21 0 0 0 14.3 4.2c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z"/></svg>';

function icono(nombre) {
  return `<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre]}</svg>`;
}

function soles(valor) {
  return 'S/ ' + valor.toLocaleString('en-US');
}

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function capital(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

function buscarMarca(id) {
  const clave = (id || '').toLowerCase();
  return MARCAS.find((m) => m.id === clave);
}

function buscarProducto(marcaId, productoId) {
  const marca = buscarMarca(marcaId);
  const producto = marca && marca.productos.find((p) => p.id === productoId);
  return producto ? { marca, producto } : null;
}

function todosLosProductos() {
  return MARCAS.flatMap((marca) => marca.productos.map((producto) => ({ marca, producto })));
}

function enlaceProducto(marca, producto) {
  return `producto.html?marca=${marca.id}&id=${producto.id}`;
}

function enlaceWhatsapp(mensaje) {
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}

const tonosTarjeta = new WeakMap();
const nombreTono = (color, i) => capital(color.nombre) || 'Color ' + (i + 1);

function tarjetaProducto({ marca, producto }) {
  const i = tonosTarjeta.get(producto) ?? 0;
  const foto = producto.colores[i];
  const modelo = escapar(producto.nombre);
  const nombre = escapar(nombreTono(foto, i));
  const enlace = enlaceProducto(marca, producto) + '&color=' + i;
  const unica = producto.colores.length === 1;
  const opciones = producto.colores.map((c, j) => {
    const tono = escapar(nombreTono(c, j));
    if (unica) return `<span class="tono-unico" style="--tono:${c.hex}"></span>`;
    return `<button type="button" data-color="${j}" title="${tono}" aria-label="${tono}" aria-pressed="${i === j}" style="--tono:${c.hex}"></button>`;
  }).join('');
  return `<article class="tarjeta modelo" data-marca="${marca.id}" data-modelo="${producto.id}">
    ${cintaProducto(producto.etiqueta)}
    <div class="modelo-datos"><span>${escapar(marca.nombre)}</span><span>${producto.tipo === 'electrica' ? 'Eléctrica' : 'Combustión'}</span></div>
    <div class="tarjeta-foto"><img src="${foto.img}" alt="${modelo} · ${nombre}" loading="lazy" width="300" height="300"></div>
    <div class="tarjeta-cuerpo">
      <h3 class="tarjeta-nombre">${modelo}</h3>
      <div class="modelo-precio"><span class="precio">${precioProducto(producto)}</span>
        <a href="${enlace}" aria-label="Ver ficha de ${modelo}">Ver ficha ${icono('derecha')}</a>
      </div>
      <div class="modelo-tonos">
        <div class="muestras" role="group" aria-label="Colores de ${modelo}">${opciones}</div>
        <span class="tono-actual" aria-live="polite">${unica ? 'Único · ' : ''}${nombre}</span>
      </div>
    </div>
  </article>`;
}

// Medir una vez por carga, también al cambiar de color. Conservar la zona
// segura completa si el navegador no permite leer la foto.
function medirEsquinaModelo(img) {
  const tarjeta = img.closest('.modelo:has(.cinta-producto)');
  if (!tarjeta) return;
  tarjeta.style.removeProperty('--libre-x');
  tarjeta.style.removeProperty('--libre-y');
  const lienzo = document.createElement('canvas');
  const lado = lienzo.width = lienzo.height = 128;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, lado, lado);
  let datos;
  try {
    datos = ctx.getImageData(0, 0, lado, lado).data;
  } catch { return; }
  const ancho = img.naturalWidth, alto = img.naturalHeight;
  let libre = Math.min(ancho, alto) * .36;
  for (let y = 0; y * alto < libre * lado; y++) {
    for (let x = 0; x * ancho + y * alto < libre * lado; x++) {
      const i = ((y + 1) * lado - 1 - x) * 4;
      if (datos[i + 3] > 16 && Math.min(datos[i], datos[i + 1], datos[i + 2]) < 240) {
        libre = (x * ancho + y * alto) / lado;
      }
    }
  }
  tarjeta.style.setProperty('--libre-x', libre / ancho);
  tarjeta.style.setProperty('--libre-y', libre / alto);
}

document.addEventListener('load', e => {
  if (e.target.matches?.('.modelo .tarjeta-foto img')) medirEsquinaModelo(e.target);
}, true);

document.addEventListener('click', e => {
  const boton = e.target.closest('.modelo [data-color]');
  if (!boton) return;
  const tarjeta = boton.closest('.modelo');
  const {marca, producto} = buscarProducto(tarjeta.dataset.marca, tarjeta.dataset.modelo);
  const i = Number(boton.dataset.color);
  const color = producto.colores[i];
  const nombre = nombreTono(color, i);
  tonosTarjeta.set(producto, i);
  const imagen = tarjeta.querySelector('img');
  imagen.src = color.img;
  imagen.alt = producto.nombre + ' · ' + nombre;
  tarjeta.querySelector('.tono-actual').textContent = nombre;
  tarjeta.querySelector('a').href = enlaceProducto(marca, producto) + '&color=' + i;
  tarjeta.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', b === boton));
});

function leerCarrito() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_CARRITO) || '[]');
    if (!Array.isArray(datos)) return [];
    return datos.flatMap(item => {
      const actual = buscarProducto(item.marca, item.id);
      const color = actual?.producto.colores.find(c => c.hex === item.color?.hex);
      if (!color) return [];
      return [{...item, nombre:actual.producto.nombre, precio:actual.producto.precio,
        img:color.img, color:{hex:color.hex,nombre:color.nombre}}];
    });
  } catch {
    return [];
  }
}

function guardarCarrito(carrito) {
  try {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
  } catch {
    avisar('No pudimos guardar los cambios del carrito.');
    return false;
  }
  actualizarContador();
  document.dispatchEvent(new Event('carrito-actualizado'));
  return true;
}

function mismaVariante(a,b) {
  return a.marca === b.marca && a.id === b.id && a.color.hex === b.color.hex;
}

function agregarAlCarrito(item) {
  const carrito = leerCarrito();
  const igual = carrito.find((x) => mismaVariante(x,item));
  if (igual) igual.cantidad += item.cantidad;
  else carrito.push(item);
  return guardarCarrito(carrito);
}

function totalCarrito(carrito) {
  return carrito.reduce((suma, x) => suma + x.precio * x.cantidad, 0);
}

function actualizarContador() {
  const cantidad = leerCarrito().reduce((s, x) => s + x.cantidad, 0);
  document.querySelectorAll('.contador').forEach((el) => {
    el.textContent = cantidad;
    el.dataset.vacio = cantidad === 0;
  });
  const boton = document.querySelector('.boton-carrito');
  if (boton) boton.setAttribute('aria-label', `Carrito, ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'}`);
}

let temporizadorAviso;
function avisar(texto) {
  let aviso = document.querySelector('.aviso');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.className = 'aviso';
    aviso.setAttribute('role', 'status');
    document.body.append(aviso);
  }
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => (aviso.hidden = true), 2600);
}

function pintarCabecera() {
  const pagina = document.body.dataset.pagina;
  const actual = (nombre) => (pagina === nombre ? ' aria-current="page"' : '');
  const marcas = MARCAS.map((m) => `<li><a href="marca.html?marca=${m.id}">${escapar(m.nombre)}</a></li>`).join('');
  const consulta = new URLSearchParams(location.search).get('q') || '';
  document.getElementById('cabecera').outerHTML = `
    <a class="saltar" href="#contenido">Ir al contenido</a>
    <header class="cabecera">
      <div class="contenedor cabecera-fila">
        <a class="marca-sitio" href="index.html"><img src="img/logo.png" alt="Raymundo Motos, inicio" width="224" height="28"></a>
        <nav aria-label="Principal">
          <ul class="menu">
            <li><a href="marca.html"${actual('catalogo')}>Catálogo</a></li>
            <li><a href="marca.html?tipo=electrica">Eléctricas</a></li>
            <li class="menu-marcas">
              <button type="button" aria-expanded="false" aria-controls="panel-marcas">Marcas</button>
              <ul class="panel-marcas" id="panel-marcas" role="list">${marcas}</ul>
            </li>
            <li><a href="nosotros.html"${actual('nosotros')}>Nosotros</a></li>
            <li><a href="como-comprar.html"${actual('como-comprar')}>Cómo comprar</a></li>
          </ul>
        </nav>
        <form class="buscador" role="search" action="marca.html">
          <label class="oculto" for="buscar">Buscar motos</label>
          <input id="buscar" name="q" type="search" placeholder="Busca un modelo o marca" value="${escapar(consulta)}" autocomplete="off">
          <button type="submit" aria-label="Buscar">${icono('buscar')}</button>
        </form>
        <button class="boton-carrito" type="button" aria-label="Carrito">${icono('carrito')}<span class="contador" data-vacio="true">0</span></button>
        <button class="boton-menu" type="button" aria-label="Abrir menú" aria-expanded="false">${icono('menu')}</button>
      </div>
    </header>`;

  const cabecera = document.querySelector('.cabecera');
  const botonMenu = cabecera.querySelector('.boton-menu');
  botonMenu.addEventListener('click', () => {
    const abierto = cabecera.classList.toggle('menu-abierto');
    botonMenu.setAttribute('aria-expanded', abierto);
    botonMenu.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    botonMenu.innerHTML = icono(abierto ? 'cerrar' : 'menu');
  });

  const menuMarcas = cabecera.querySelector('.menu-marcas');
  const botonMarcas = menuMarcas.querySelector('button');
  const alternarMarcas = (abrir) => {
    menuMarcas.classList.toggle('abierto', abrir);
    botonMarcas.setAttribute('aria-expanded', abrir);
  };
  botonMarcas.addEventListener('click', () => alternarMarcas(!menuMarcas.classList.contains('abierto')));
  document.addEventListener('click', (e) => {
    if (!menuMarcas.contains(e.target)) alternarMarcas(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') alternarMarcas(false);
  });

  cabecera.querySelector('.boton-carrito').addEventListener('click', abrirCarrito);
}

function pintarPie() {
  document.getElementById('pie').outerHTML = `
    <footer class="pie">
      <div class="contenedor pie-rejilla">
        <div class="pie-local">
          <a class="pie-marca" href="index.html"><img class="pie-logo" src="img/logo-footer.png" alt="Raymundo Motos, inicio" width="800" height="97" loading="lazy"></a>
          <a class="pie-dato" href="index.html#tienda">${icono('ubicacion')}<span>Calle Héroes de la Breña 389<br>Jauja, Junín</span></a>
          <div class="pie-dato">${icono('reloj')}<span>Lunes a domingo<br>9:00 a. m. a 10:00 p. m.</span></div>
        </div>
        <nav aria-labelledby="pie-nav">
          <h2 id="pie-nav">Explora</h2>
          <ul>
            <li><a href="marca.html">Catálogo completo</a></li>
            <li><a href="marca.html?tipo=electrica">Motos eléctricas</a></li>
            <li><a href="marca.html?tipo=combustion">Motos a combustión</a></li>
            <li><a href="como-comprar.html">Cómo comprar</a></li>
            <li><a href="nosotros.html">Nosotros</a></li>
          </ul>
        </nav>
        <div>
          <h2>Contacto</h2>
          <ul>
            <li><a class="pie-dato" href="${enlaceWhatsapp('Hola, vengo de la página web de Raymundo Motos.')}" target="_blank" rel="noopener">${WHATSAPP_SVG}<span>WhatsApp 900 805 307</span></a></li>
            <li><a class="pie-dato" href="mailto:richardraymundoperu@gmail.com">${icono('correo')}<span>richardraymundoperu@gmail.com</span></a></li>
            <li><a class="pie-dato" href="https://www.facebook.com/share/1M8bxJRZtQ/?mibextid=wwXIfr" target="_blank" rel="noopener">${FACEBOOK_SVG}<span>Facebook</span></a></li>
          </ul>
        </div>
        <div class="pie-pagos">
          <h2>Medios de pago</h2>
          <img class="pie-tarjetas" src="img/tienda/tarjetas.png" alt="Izipay: Visa, Mastercard, American Express, Diners Club, Oh!, CMR, Cencosud y Ripley" width="400" height="400" loading="lazy">
          <p>Aceptamos todas las tarjetas.</p>
        </div>
      </div>
      <div class="pie-final">
        <div class="contenedor">
          <span>© ${new Date().getFullYear()} Raymundo Motos · Tiendas Raymundo · RUC 10207211180</span>
          <a href="politicas.html">Privacidad y términos de uso</a>
          <span>Desarrollado por <strong>Abigail Raymundo</strong></span>
        </div>
      </div>
    </footer>
    <a class="flotante-whatsapp" href="${enlaceWhatsapp('Hola, vengo de la página web de Raymundo Motos, tengo una consulta.')}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">${WHATSAPP_SVG}</a>
    <dialog class="cajon" aria-labelledby="titulo-carrito">
      <div class="cajon-cabeza">
        <h2 id="titulo-carrito">${icono('carrito')} Tu carrito</h2>
        <button class="cerrar" type="button" aria-label="Cerrar carrito" autofocus>${icono('cerrar')}</button>
      </div>
      <div class="cajon-cuerpo"></div>
      <div class="recuperar" role="status" hidden></div>
      <div class="cajon-pie"></div>
    </dialog>`;

  const panel = document.querySelector('.cajon');
  panel.addEventListener('click', e => {
    if (e.target === panel && e.clientX < panel.getBoundingClientRect().left) panel.close();
    if (e.target.closest('.cerrar, .seguir')) panel.close();
    const boton = e.target.closest('[data-accion]');
    if (boton) editarCarrito(boton);
  });
  panel.addEventListener('change', e => {
    if (e.target.matches('.tono-carrito select')) editarCarrito(e.target);
  });
  panel.addEventListener('close', () => { eliminado = null; });
}

let eliminado = null;

function filaCarrito(item, indice) {
  const producto = buscarProducto(item.marca, item.id)?.producto;
  const colores = producto?.colores || [item.color];
  const i = Math.max(0, colores.findIndex(c => c.hex === item.color.hex));
  const tono = colores[i];
  const nombre = escapar(item.nombre);
  const opciones = colores.map((c,j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${escapar(nombreTono(c,j))}</option>`).join('');
  const enlace = enlaceProducto({id:item.marca}, item) + '&color=' + i;
  return `<article class="linea-carrito" data-indice="${indice}" aria-label="${nombre}, ${escapar(nombreTono(tono,i))}">
    <a class="foto-carrito" href="${escapar(enlace)}" aria-label="Ver ficha de ${nombre}"><img src="${escapar(item.img)}" alt=""></a>
    <div class="info-carrito">
      <span>${escapar(item.marcaNombre)}</span>
      <a href="${escapar(enlace)}">${nombre}</a>
      <div class="tono-carrito">
        <span style="background:${escapar(tono.hex)}"></span>
        ${colores.length > 1 ? `<select aria-label="Color de ${nombre}">${opciones}</select>` : escapar(nombreTono(tono,i))}
      </div>
      <small>${soles(item.precio)} por unidad</small>
    </div>
    <button class="eliminar-item" type="button" data-accion="quitar" aria-label="Quitar ${nombre} del carrito" title="Quitar del carrito">
      <svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
    </button>
    <div class="acciones-carrito">
      <div class="cantidad">
        <button type="button" data-accion="menos" aria-label="Quitar una unidad de ${nombre}" ${item.cantidad <= 1 ? 'disabled' : ''}>−</button>
        <span>${item.cantidad}</span>
        <button type="button" data-accion="mas" aria-label="Agregar una unidad de ${nombre}">+</button>
      </div>
      <strong>${soles(item.precio * item.cantidad)}</strong>
    </div>
  </article>`;
}

function editarCarrito(control) {
  const lista = leerCarrito();
  const accion = control.dataset.accion || 'color';
  let i = Number(control.closest('[data-indice]')?.dataset.indice);
  let foco;
  if (accion === 'deshacer' && eliminado) {
    const {item, indice} = eliminado;
    i = lista.findIndex(x => mismaVariante(x,item));
    if (i >= 0) lista[i].cantidad += item.cantidad;
    else {
      i = Math.min(indice,lista.length);
      lista.splice(i,0,item);
    }
    eliminado = null;
    foco = '[data-accion="mas"]';
  } else {
    const item = lista[i];
    if (!item) return;
    if (accion === 'quitar') {
      eliminado = {item,indice:i};
      lista.splice(i,1);
    } else if (accion === 'color') {
      const tono = buscarProducto(item.marca,item.id).producto.colores[Number(control.value)];
      item.color = {hex:tono.hex,nombre:tono.nombre};
      item.img = tono.img;
      const otro = lista.find(x => x !== item && mismaVariante(x,item));
      if (otro) {
        otro.cantidad += item.cantidad;
        lista.splice(i,1);
        i = lista.indexOf(otro);
      }
      foco = 'select';
    } else {
      item.cantidad = Math.max(1,item.cantidad + (accion === 'mas' ? 1 : -1));
      foco = accion === 'menos' && item.cantidad > 1 ? '[data-accion="menos"]' : '[data-accion="mas"]';
    }
  }
  if (!guardarCarrito(lista)) return;
  pintarCarrito();
  const destino = foco ? `.linea-carrito[data-indice="${i}"] ${foco}` : '[data-accion="deshacer"]';
  document.querySelector(destino)?.focus({preventScroll:true});
}

function pintarCarrito() {
  const lista = leerCarrito();
  const cuerpo = document.querySelector('.cajon-cuerpo');
  const pie = document.querySelector('.cajon-pie');
  const recuperar = document.querySelector('.recuperar');
  recuperar.hidden = !eliminado;
  recuperar.innerHTML = eliminado ? `<span>Quitaste ${escapar(eliminado.item.nombre)}</span><button data-accion="deshacer" type="button">Deshacer</button>` : '';
  cuerpo.classList.toggle('sin-items', !lista.length);
  if (!lista.length) {
    cuerpo.innerHTML = `<div class="carrito-vacio">${icono('carrito')}<h3>Tu carrito está vacío</h3>
      <p>Elige un modelo y su color para empezar tu pedido.</p>
      <a class="boton" href="marca.html">Ver catálogo ${icono('derecha')}</a></div>`;
    pie.hidden = true;
    pie.innerHTML = '';
    return;
  }
  pie.hidden = false;
  cuerpo.innerHTML = lista.map(filaCarrito).join('');
  const unidades = lista.reduce((n,x) => n + x.cantidad,0);
  const enPedido = !!document.getElementById('formulario');
  pie.innerHTML = `
    <div class="importe-carrito" aria-live="polite"><span>Total <small>(${unidades} ${unidades === 1 ? 'unidad' : 'unidades'})</small></span><strong>${soles(totalCarrito(lista))}</strong></div>
    <p>Coordina el pago y la entrega por WhatsApp al enviar tu orden.</p>
    ${enPedido ? '<button type="button" class="boton seguir">Volver al pedido</button>' : `<a class="boton" href="checkout.html">Hacer mi pedido ${icono('derecha')}</a>`}
    <a class="mas-motos" href="marca.html">Seguir comprando</a>`;
}

function abrirCarrito() {
  const panel = document.querySelector('.cajon');
  pintarCarrito();
  panel.showModal();
  panel.querySelector('.cajon-cuerpo').scrollTop = 0;
}

pintarCabecera();
pintarPie();
actualizarContador();
window.addEventListener('storage', e => {
  if (e.key && e.key !== CLAVE_CARRITO) return;
  actualizarContador();
  if (document.querySelector('.cajon').open) pintarCarrito();
  document.dispatchEvent(new Event('carrito-actualizado'));
});
