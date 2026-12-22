const enPortada = MARCAS.filter(m => m.carrusel !== false).sort((a,b) => (a.orden ?? 0) - (b.orden ?? 0));
const cantidadMarcas = document.getElementById('cantidad-marcas');
if (cantidadMarcas) cantidadMarcas.textContent = enPortada.length === 1 ? '1 marca' : enPortada.length + ' marcas';
if (!enPortada.length) document.getElementById('elige-marca').hidden = true;
document.querySelectorAll('[data-icono]').forEach((el) => {
  el.outerHTML = el.dataset.icono === 'whatsapp' ? WHATSAPP_SVG : icono(el.dataset.icono);
});

document.getElementById('marcas').innerHTML = enPortada.map(
  (m) => `<a class="marca-opcion" href="marca.html?marca=${m.id}">
    <span class="tile-marca"><img src="${m.logo}" alt="" width="320" height="75" loading="lazy"></span>
    <strong>${escapar(m.nombre)}</strong>
    <span class="cantidad-modelos">${m.productos.length} ${m.productos.length === 1 ? 'modelo' : 'modelos'}</span>
  </a>`
).join('');

const electricas = todosLosProductos().filter((x) => x.producto.tipo === 'electrica').slice(0, 8);
document.getElementById('electricas').innerHTML = electricas.map(tarjetaProducto).join('');

const combustion = ['honda', 'yamaha', 'bajaj', 'suzuki', 'ronco', 'zontes', 'advance', 'kamax']
  .map((id) => buscarMarca(id)).filter(Boolean)
  .map((marca) => ({ marca, producto: marca.productos.find((p) => p.tipo === 'combustion') }))
  .filter((x) => x.producto);
document.getElementById('combustion').innerHTML = combustion.map(tarjetaProducto).join('');

for (const id of ['electricas','combustion']) {
  const rejilla = document.getElementById(id);
  if (!rejilla.childElementCount) rejilla.closest('section').hidden = true;
}
const banner = document.querySelector('.banner');
if (typeof BANNERS !== 'undefined') {
  const elementos = BANNERS.map((b,i) => {
    const img = new Image(1920,800);
    img.alt = b.nombre;
    if (i) img.loading = 'lazy';
    else img.fetchPriority = 'high';
    img.src = b.img;
    return img;
  });
  banner.prepend(...elementos);
}
const imagenes = [...banner.querySelectorAll('img')];
const puntos = banner.querySelector('.banner-puntos');
banner.querySelector('.izq').innerHTML = icono('izquierda');
banner.querySelector('.der').innerHTML = icono('derecha');
let actual = 0;
puntos.innerHTML = imagenes.map((_, i) => `<button type="button" aria-label="Ver promoción ${i + 1}"></button>`).join('');
const botones = [...puntos.querySelectorAll('button')];

function mostrar(indice) {
  actual = (indice + imagenes.length) % imagenes.length;
  imagenes.forEach((img, i) => img.classList.toggle('activa', i === actual));
  botones.forEach((b, i) => b.setAttribute('aria-current', i === actual));
}

botones.forEach((b, i) => b.addEventListener('click', () => mostrar(i)));
banner.querySelector('.izq').addEventListener('click', () => mostrar(actual - 1));
banner.querySelector('.der').addEventListener('click', () => mostrar(actual + 1));
mostrar(0);

const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let giro;
function iniciarGiro() {
  clearInterval(giro);
  if (!quieto && imagenes.length > 1 && !banner.matches(':hover, :focus-within'))
    giro = setInterval(() => mostrar(actual + 1), 6000);
}
if (imagenes.length < 2) banner.querySelectorAll('button,.banner-puntos').forEach(b => b.hidden = true);
iniciarGiro();
banner.addEventListener('mouseleave', iniciarGiro);
banner.addEventListener('focusout', () => requestAnimationFrame(iniciarGiro));
banner.addEventListener('mouseenter', () => clearInterval(giro));
banner.addEventListener('focusin', () => clearInterval(giro));

// Reciclar los enlaces originales mantiene el recorrido circular sin duplicar marcas.
function iniciarMarcas() {
  const fila = document.getElementById('marcas');
  const ventana = fila.parentElement;
  const carrusel = ventana.parentElement;
  const [anterior, siguiente] = carrusel.querySelectorAll('button');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  let intervalo, avance, toque;
  let encima = false;

  function actualizar() {
    const visibles = Number(getComputedStyle(fila).getPropertyValue('--visibles'));
    const caben = fila.childElementCount <= visibles;
    anterior.disabled = siguiente.disabled = caben;
    anterior.style.visibility = siguiente.style.visibility = caben ? 'hidden' : '';
    fila.style.justifyContent = caben ? 'center' : 'start';
    [...fila.children].forEach((enlace, i) => { enlace.inert = i >= visibles; });
  }

  function mover(direccion) {
    if (anterior.disabled) return;
    if (avance) avance.finish();
    const paso = 100 / Number(getComputedStyle(fila).getPropertyValue('--visibles'));
    if (direccion < 0) fila.prepend(fila.lastElementChild);
    const cuadros = [{ transform: 'translateX(0)' }, { transform: 'translateX(-' + paso + '%)' }];
    const animacion = fila.animate(direccion > 0 ? cuadros : cuadros.reverse(), {
      duration: reducir.matches ? 0 : 380,
      easing: 'ease-in-out'
    });
    avance = animacion;
    animacion.finished.then(() => {
      if (direccion > 0) fila.append(fila.firstElementChild);
      if (avance === animacion) avance = null;
      actualizar();
    });
  }

  function programar() {
    clearInterval(intervalo);
    if (!encima && !toque && !document.hidden && !reducir.matches &&
        !carrusel.querySelector(':focus-visible')) {
      intervalo = setInterval(() => mover(1), 2000);
    }
  }

  anterior.onclick = () => { mover(-1); programar(); };
  siguiente.onclick = () => { mover(1); programar(); };
  carrusel.addEventListener('pointerenter', e => {
    encima = e.pointerType === 'mouse';
    programar();
  });
  carrusel.addEventListener('pointerleave', () => { encima = false; programar(); });
  carrusel.addEventListener('focusin', programar);
  carrusel.addEventListener('focusout', () => requestAnimationFrame(programar));
  ventana.addEventListener('touchstart', e => {
    toque = e.touches.length === 1 ? e.touches[0] : null;
    programar();
  }, { passive: true });
  ventana.addEventListener('touchend', e => {
    if (!toque) return;
    const dx = e.changedTouches[0].clientX - toque.clientX;
    const dy = e.changedTouches[0].clientY - toque.clientY;
    if (Math.abs(dx) > Math.max(32, Math.abs(dy))) {
      if (e.cancelable) e.preventDefault();
      mover(dx < 0 ? 1 : -1);
    }
    toque = null;
    programar();
  }, { passive: false });
  ventana.addEventListener('touchcancel', () => { toque = null; programar(); });
  document.addEventListener('visibilitychange', programar);
  reducir.addEventListener('change', programar);
  new ResizeObserver(actualizar).observe(fila);
  actualizar();
  programar();
}
if (enPortada.length) iniciarMarcas();
