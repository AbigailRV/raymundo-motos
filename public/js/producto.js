// Mantener las unidades y condiciones de la ficha original.
function fichaTecnica(producto) {
  const electrica = producto.tipo === 'electrica';
  const datos = producto.specs.filter(([k,v]) => !['Marca','Modelo'].includes(k) && String(v).trim());
  const claves = electrica
    ? ['Potencia nominal','Velocidad máxima','Carga máxima','Potencia máxima','Peso en seco','Batería']
    : ['Cilindrada','Potencia máxima','Potencia','Tracción','Velocidad máxima','Peso en vacío','Peso seco','Capacidad de tanque','Carga útil','Peso','Arranque'];
  const destacados = claves.map(k => datos.find(([nombre,v]) => nombre === k && v.length <= 24 && v !== '-'))
    .filter(Boolean).slice(0,3);
  const resumen = destacados.map(([k,v]) => `<div><dt>${escapar(k)}</dt><dd>${escapar(v)}</dd></div>`).join('');
  const prioridades = electrica
    ? [/^autonomía/i, /^batería$|capacidad de la batería/i, /tiempo de carga/i, /^freno/i, /potencia máxima/i, /^peso/i]
    : [/^motor$|tipo de motor/i, /^transmisión/i, /tanque|depósito|capacidad de combustible/i, /^freno/i, /^arranque/i, /^peso/i];
  const usados = new Set(destacados.map(([k]) => k));
  const filas = [];
  for (const patron of [...prioridades, /suspensión/i, /llanta|neumático/i, /velocidad máxima|potencia|carga máxima|tracción|torque/i, /altura del asiento/i]) {
    if (filas.length === 5) break;
    const grupo = datos.filter(([k,v]) => patron.test(k) && !usados.has(k) && v !== '-');
    if (!grupo.length) continue;
    const clave = grupo[0][0];
    usados.add(clave);
    const valores = [...new Set(grupo.filter(([k]) => k === clave).map(([,v]) => v))];
    filas.push(`<tr><th scope="row">${escapar(clave)}</th><td>${valores.map(escapar).join(' · ')}</td></tr>`);
  }
  if (!filas.length) {
    for (const [k,v] of datos.filter(([k]) => !usados.has(k)).slice(0,5))
      filas.push(`<tr><th scope="row">${escapar(k)}</th><td>${escapar(v)}</td></tr>`);
  }
  return { resumen, filas: filas.join('') };
}

const params = new URLSearchParams(location.search);
const hallado = buscarProducto(params.get('marca'), params.get('id'));
const ficha = document.getElementById('ficha');

if (!hallado) {
  document.title = 'Modelo no encontrado | Raymundo Motos';
  ficha.innerHTML = `
    <div class="listo">
      <h1>No encontramos este modelo</h1>
      <p>Puede que ya no esté disponible o que el enlace esté incompleto.</p>
      <a class="boton" href="marca.html">Ver catálogo</a>
    </div>`;
} else {
  const { marca, producto } = hallado;
  document.title = `${producto.nombre} ${marca.nombre} | Raymundo Motos`;
  document.querySelector('meta[name="description"]').content = `${producto.nombre} de ${marca.nombre} a ${soles(producto.precio)} en Raymundo Motos, Jauja.`;

  const fotos = [...producto.colores.map((c) => ({ img: c.img, color: c.hex })), ...producto.fotos.map((img) => ({ img, color: null }))];
  let color = producto.colores[0];
  let cantidad = 1;

  const muestras = producto.colores
    .map(
      (c, i) => `<label title="${escapar(capital(c.nombre))}"><input type="radio" name="color" value="${i}"${i === 0 ? ' checked' : ''} aria-label="${escapar(capital(c.nombre) || 'Color ' + (i + 1))}"><span style="background:${c.hex}"></span></label>`
    )
    .join('');

  const {resumen, filas} = fichaTecnica(producto);

  ficha.innerHTML = `
    <ol class="migas" style="margin-top:24px">
      <li><a href="index.html">Inicio</a></li>
      <li><a href="marca.html">Catálogo</a></li>
      <li><a href="marca.html?marca=${marca.id}">${escapar(marca.nombre)}</a></li>
      <li>${escapar(producto.nombre)}</li>
    </ol>
    <div class="ficha">
      <div>
        <div class="galeria-principal">
          <button type="button" id="ampliar" aria-label="Ampliar foto">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M6 10h8M10 6v8"/></svg>
          </button>
          <img id="foto" src="${fotos[0].img}" alt="${escapar(producto.nombre)}" width="900" height="900"></div>
        ${fotos.length > 1 ? `<div class="miniaturas" role="group" aria-label="Fotos">${fotos.map((f, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" aria-label="Ver foto ${i + 1}"><img src="${f.img}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </div>
      <div class="ficha-info">
        <div class="marca-ficha"><a class="tile-marca" href="marca.html?marca=${marca.id}"><img src="${marca.logo}" alt="Ver más motos ${escapar(marca.nombre)}" width="150" height="35"></a>
          <span>${producto.tipo === 'electrica' ? 'Eléctrica' : 'A combustión'}</span>
        </div>
        <div class="titulo-con-etiqueta"><h1>${escapar(producto.nombre)}</h1>${insigniaProducto(producto.etiqueta)}</div>
        <p class="ficha-precio">${soles(producto.precio)}</p>
        ${resumen ? `<dl class="claves">${resumen}</dl>` : ''}
        <fieldset class="elegir-color">
          <legend>Color: <span id="nombre-color">${escapar(capital(color.nombre))}</span></legend>
          <div class="muestras">${muestras}</div>
        </fieldset>
        <div class="comprar">
          <div class="cantidad">
            <button type="button" id="menos" aria-label="Quitar una unidad">−</button>
            <input id="cantidad" type="text" inputmode="numeric" value="1" aria-label="Cantidad">
            <button type="button" id="mas" aria-label="Agregar una unidad">+</button>
          </div>
          <button class="boton" type="button" id="agregar">${icono('carrito')} Agregar al carrito</button>
        </div>
        <a class="boton boton-whatsapp" id="consultar" target="_blank" rel="noopener">${WHATSAPP_SVG} Consultar por WhatsApp</a>
        <p class="ficha-nota">${icono('tarjeta')} <span>Aceptamos todas las tarjetas. Coordinamos el pago y la entrega por WhatsApp.</span></p>
        <section ${filas ? '' : 'hidden'} id="datos-tecnicos" aria-labelledby="titulo-datos">
          <h2 id="titulo-datos">Especificaciones</h2>
          <table class="especificaciones"><tbody>${filas}</tbody></table>
        </section>
      </div>
    </div>
    <dialog id="vista-foto" aria-label="Foto ampliada">
      <form method="dialog"><button aria-label="Cerrar foto">${icono('cerrar')}</button></form>
      <img alt="">
    </dialog>`;

  const vista = document.getElementById('vista-foto');
  document.getElementById('ampliar').onclick = () => {
    const grande = vista.querySelector('img');
    grande.src = foto.src;
    grande.alt = foto.alt;
    vista.showModal();
  };
  vista.onclick = e => { if (e.target === vista) vista.close(); };
  document.querySelector('.flotante-whatsapp')?.remove();

  const foto = document.getElementById('foto');
  const miniaturas = [...document.querySelectorAll('.miniaturas button')];
  const verFoto = (i) => {
    foto.src = fotos[i].img;
    foto.alt = producto.nombre + (producto.colores[i] ? ' · ' + nombreTono(producto.colores[i], i) : '');
    miniaturas.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  };
  const radios = [...ficha.querySelectorAll('input[name="color"]')];
  miniaturas.forEach((b,i) => {
    if (radios[i]) b.setAttribute('aria-label', 'Ver en ' + nombreTono(producto.colores[i], i));
    b.onclick = () => radios[i] ? elegir(i) : verFoto(i);
  });

  const consultar = document.getElementById('consultar');
  const actualizarConsulta = () => {
    const tono = color.nombre ? ` en color ${color.nombre}` : '';
    consultar.href = enlaceWhatsapp(`Hola, vengo de la página web de Raymundo Motos. Quiero información sobre la ${producto.nombre} de ${marca.nombre}${tono} (${soles(producto.precio)}).`);
  };
  function elegir(i) {
    radios[i].checked = true;
    color = producto.colores[i];
    document.getElementById('nombre-color').textContent = nombreTono(color, i) + (color.automatica ? ' · Tono simulado' : '');
    verFoto(i);
    actualizarConsulta();
    if (params.get('color') !== String(i)) {
      params.set('color', i);
      history.replaceState(null, '', '?' + params + location.hash);
    }
  }
  radios.forEach((r,i) => r.onchange = () => elegir(i));
  const elegido = Number(params.get('color'));
  elegir(producto.colores[elegido] ? elegido : 0);

  const campo = document.getElementById('cantidad');
  const fijar = (n) => {
    cantidad = Math.min(20, Math.max(1, n || 1));
    campo.value = cantidad;
  };
  document.getElementById('menos').addEventListener('click', () => fijar(cantidad - 1));
  document.getElementById('mas').addEventListener('click', () => fijar(cantidad + 1));
  campo.addEventListener('change', () => fijar(parseInt(campo.value, 10)));

  document.getElementById('agregar').addEventListener('click', () => {
    const guardado = agregarAlCarrito({ marca: marca.id, marcaNombre: marca.nombre, id: producto.id, nombre: producto.nombre, precio: producto.precio, color: { hex: color.hex, nombre: color.nombre }, img: color.img, cantidad });
    if (guardado) abrirCarrito();
  });

  const otros = marca.productos.filter((p) => p.id !== producto.id).slice(0, 4);
  if (otros.length) {
    document.getElementById('relacionados').hidden = false;
    document.getElementById('titulo-relacionados').textContent = `Otros modelos ${marca.nombre}`;
    const enlace = document.getElementById('enlace-marca');
    enlace.href = `marca.html?marca=${marca.id}`;
    enlace.textContent = `Ver todas las ${marca.nombre}`;
    document.getElementById('otros').innerHTML = otros.map((p) => tarjetaProducto({ marca, producto: p })).join('');
  }
}
