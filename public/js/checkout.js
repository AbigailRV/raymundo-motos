const zona = document.getElementById('zona-pedido');
const formulario = document.getElementById('formulario');
let carrito = leerCarrito();

function pintarResumen() {
  document.getElementById('lineas').innerHTML = carrito
    .map(
      (x) => `
      <div class="item-carrito">
        <img src="${x.img}" alt="" width="60" height="60">
        <div>
          <p><strong>${escapar(x.nombre)}</strong></p>
          <p class="item-detalle">${escapar(x.marcaNombre)}${x.color.nombre ? ', ' + escapar(x.color.nombre) : ''}, ${x.cantidad} ${x.cantidad === 1 ? 'unidad' : 'unidades'}</p>
        </div>
        <span class="precio">${soles(x.precio * x.cantidad)}</span>
      </div>`
    )
    .join('');
  document.getElementById('total').textContent = soles(totalCarrito(carrito));
}

function marcarError(campo, mensaje) {
  const label = campo.closest('label');
  label.querySelector('.error')?.remove();
  campo.removeAttribute('aria-invalid');
  campo.removeAttribute('aria-describedby');
  if (!mensaje) return;
  const id = `error-${campo.name}`;
  campo.setAttribute('aria-invalid', 'true');
  campo.setAttribute('aria-describedby', id);
  label.insertAdjacentHTML('beforeend', `<span class="error" id="${id}">${mensaje}</span>`);
}

function validar(campo) {
  const valor = campo.value.trim();
  if (campo.required && !valor) return marcarError(campo, 'Completa este dato'), false;
  if (valor && campo.dataset.patron && !new RegExp(campo.dataset.patron).test(valor)) return marcarError(campo, campo.dataset.mensaje), false;
  marcarError(campo, '');
  return true;
}

function generarPdf(d, numero) {
  const doc = new window.jspdf.jsPDF({format:'a4', unit:'mm'});
  doc.setProperties({title:'Orden de pedido ' + numero, author:'Raymundo Motos'});
  const tinta = '#17191c', gris = '#555b64', rojo = '#c81219';
  const fecha = new Date().toLocaleDateString('es-PE', {day:'2-digit',month:'long',year:'numeric'});
  const estilo = (size, bold, color) => {
    doc.setFont('helvetica',bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  function texto(valor,x,y,size=10,bold=false,color=tinta,align='left') {
    estilo(size,bold,color);
    doc.text(String(valor),x,y,{align});
  }
  function cortar(valor,ancho,size=10,bold=false) {
    estilo(size,bold,tinta);
    return doc.splitTextToSize(valor,ancho);
  }
  function linea(y) {
    doc.setDrawColor('#dedfe2');
    doc.setLineWidth(.25);
    doc.line(17,y,193,y);
  }
  let y;
  function cabecera() {
    doc.setFillColor('#ffffff');
    doc.rect(0,0,210,297,'F');
    doc.setFillColor(rojo);
    doc.rect(0,0,210,2.5,'F');
    try {
      doc.addImage(window.logoPedido,'PNG',17,16,72,9,'marca');
    } catch {
      texto('RAYMUNDO MOTOS',17,24,17,true,rojo);
    }
    texto('Tiendas Raymundo   /   RUC 10207211180',17,32,9,false,gris);
    texto('Orden de pedido',193,19,19,true,tinta,'right');
    texto('N.º ' + numero,193,27,13,true,rojo,'right');
    texto(fecha,193,34,9,false,gris,'right');
    linea(40);
    y = 51;
  }
  function espacio(alto) {
    if (y + alto <= 269) return;
    doc.addPage();
    cabecera();
  }
  cabecera();
  const cliente = [
    d.nombre + ' ' + d.apellidos, 'DNI ' + d.dni, 'Cel. ' + d.telefono, d.correo,
    d.ruc && 'RUC ' + d.ruc, d.empresa
  ];
  const entrega = [
    d.direccion ? 'Envío a domicilio' : 'Recojo en tienda',
    d.direccion || 'Calle Héroes de la Breña 389, Jauja, Junín',
    d.direccion ? [d.distrito,d.provincia,d.departamento].join(', ') :
      'Procedencia del cliente: ' + [d.distrito,d.provincia,d.departamento].join(', '),
    d.referencia && 'Referencia: ' + d.referencia
  ];
  const columnas = [cliente, entrega].map(valores => valores.flatMap((valor,i) =>
    valor ? cortar(valor,82,10,!i).map(t => ({t,principal:!i})) : []));
  for (let i=0; i<Math.max(...columnas.map(c=>c.length)); i++) {
    const nueva = y > 262;
    espacio(7);
    if (!i || nueva) {
      texto('CLIENTE',17,y,9,true,rojo);
      texto('ENTREGA',109,y,9,true,rojo);
      y += 8;
    }
    columnas.forEach((col,j) => {
      if (col[i]) texto(col[i].t,17+j*92,y,10,col[i].principal);
    });
    y += 5.6;
  }
  y += 7;
  function encabezadoTabla() {
    doc.setFillColor(tinta);
    doc.roundedRect(17,y,176,11,1,1,'F');
    ['Modelo y color','Unid.','Precio unitario','Subtotal'].forEach((t,i) =>
      texto(t,[21,117,155,189][i],y+7,9,true,'#ffffff',i?'right':'left'));
    y += 11;
  }
  espacio(34);
  encabezadoTabla();
  for (const item of carrito) {
    const nombre = cortar(item.nombre,82,10.5,true);
    const variante = cortar([item.marcaNombre,item.color.nombre].filter(Boolean).join('  ·  '),82,9);
    const alto = 9 + 5*(nombre.length + variante.length);
    if (y+alto>269) { espacio(alto); encabezadoTabla(); }
    nombre.forEach((s,i)=>texto(s,21,y+7+i*5,10.5,true));
    variante.forEach((s,i)=>texto(s,21,y+7+(nombre.length+i)*5,9,false,gris));
    texto(item.cantidad,117,y+9,10,false,tinta,'right');
    texto(soles(item.precio),155,y+9,10,false,tinta,'right');
    texto(soles(item.precio*item.cantidad),189,y+9,10,true,tinta,'right');
    y += alto;
    linea(y);
  }
  espacio(25);
  doc.setFillColor('#f3f4f6');
  doc.roundedRect(17,y+4,176,16,1,1,'F');
  texto('Total de productos',21,y+14,11,true);
  texto(soles(totalCarrito(carrito)),189,y+14.5,15,true,rojo,'right');
  y += 31;
  if (d.comentarios) {
    const notas = cortar(d.comentarios,174);
    notas.forEach((t,i) => {
      const nueva = y>263;
      espacio(6);
      if (!i || nueva) {
        espacio(15);
        texto('COMENTARIOS',17,y,9,true,rojo);
        y += 7;
      }
      texto(t,17,y);
      y += 5;
    });
    y += 7;
  }
  espacio(28);
  doc.setFillColor(rojo);
  doc.rect(17,y,1,22,'F');
  texto('Para completar tu pedido',22,y+4,11,true);
  texto('Envía este PDF por WhatsApp al 900 805 307 para confirmar disponibilidad, pago y entrega.',22,y+11,9.5);
  texto('El total no incluye el envío. Esta orden no acredita el pago ni reserva existencias.',22,y+17,9,false,gris);
  const paginas = doc.getNumberOfPages();
  for (let i=1;i<=paginas;i++) {
    doc.setPage(i);
    linea(276);
    texto('Raymundo Motos',17,283,9.5,true);
    texto('Calle Héroes de la Breña 389, Jauja, Junín   ·   WhatsApp 900 805 307',17,289,8.5,false,gris);
    texto('Página ' + i + ' de ' + paginas,193,286,9,false,gris,'right');
  }
  return doc.output('arraybuffer');
}

if (!carrito.length) {
  zona.innerHTML = `
    <div class="listo">
      <h2>Tu carrito está vacío</h2>
      <p>Elige una moto del catálogo y agrégala al carrito para hacer tu pedido.</p>
      <a class="boton" href="marca.html">Ver catálogo</a>
    </div>`;
} else {
  pintarResumen();
  document.addEventListener('carrito-actualizado', () => {
    if (!formulario.isConnected) return;
    carrito = leerCarrito();
    pintarResumen();
    formulario.querySelector('button[type="submit"]').disabled = !carrito.length;
    if (!carrito.length) document.getElementById('lineas').innerHTML =
      '<p>Tu carrito está vacío. <a class="enlace" href="marca.html">Ver catálogo</a></p>';
  });
  formulario.querySelectorAll('.campo').forEach((c) => {
    c.addEventListener('blur', () => c.value && validar(c));
    if (c.inputMode === 'numeric') c.addEventListener('input', () => (c.value = c.value.replace(/\D/g, '')));
  });

  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!carrito.length) return;
    const campos = [...formulario.querySelectorAll('.campo')];
    const validos = campos.map(validar);
    const acepto = formulario.acepto.checked;
    document.getElementById('error-acepto').hidden = acepto;
    if (validos.includes(false) || !acepto) {
      (campos.find((c, i) => !validos[i]) || formulario.acepto).focus();
      return;
    }
    const d = Object.fromEntries(campos.map((c) => [c.name, c.value.trim()]));
    const numero = Date.now().toString().slice(-6);
    const boton = formulario.querySelector('button[type="submit"]');
    boton.disabled = true;
    boton.textContent = 'Generando...';
    if (!window.jspdf?.jsPDF) {
      boton.disabled = false;
      boton.textContent = 'Generar mi orden de pedido';
      avisar('No cargó el generador de PDF. Recarga la página para volver a intentarlo.');
      return;
    }
    let archivo;
    try {
      const datosPdf = generarPdf(d, numero);
      if (!datosPdf?.byteLength) throw new Error('PDF vacío');
      archivo = URL.createObjectURL(new Blob([datosPdf], {type:'application/pdf'}));
    } catch (error) {
      console.error('Error al crear el PDF', error.name);
      boton.disabled = false;
      boton.textContent = 'Generar mi orden de pedido';
      avisar('No se pudo generar el PDF. Inténtalo otra vez.');
      return;
    }
    const lineas = carrito.map((x) => `- ${x.cantidad} × ${x.nombre} (${x.marcaNombre})${x.color.nombre ? ', ' + x.color.nombre : ''}`).join('\n');
    const mensaje = `Hola Raymundo Motos, soy ${d.nombre} ${d.apellidos}. Hice el pedido N.° ${numero} en la web:\n${lineas}\nTotal: ${soles(totalCarrito(carrito))}\nTe envío el PDF con mis datos.`;
    const productos = document.getElementById('lineas').innerHTML;
    const total = soles(totalCarrito(carrito));
    const nombrePdf = `Pedido-Raymundo-Motos-${numero}.pdf`;
    document.body.classList.add('orden-lista');
    document.title = `Orden N.° ${numero} | Raymundo Motos`;
    zona.innerHTML = `
      <div class="orden-grid">
        <section class="orden-envio">
          <div class="orden-numero">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/></svg>
            Orden N.° ${numero}
          </div>
          <h1 tabindex="-1">Tu orden está lista</h1>
          <p>Falta enviarla a la tienda. Abre WhatsApp, adjunta el PDF desde <strong>Descargas</strong> y envía el mensaje al <strong>900 805 307</strong>.</p>
          <a id="descargar-pedido" href="${archivo}" download="${nombrePdf}">
            <svg aria-hidden="true" width="32" height="36" viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 2h14l8 8v24H5zM19 2v9h8M16 15v12m-5-5 5 5 5-5"/></svg>
            <span>${nombrePdf}</span><b>Descargar PDF</b>
          </a>
          <a class="boton" href="${enlaceWhatsapp(mensaje)}" target="_blank" rel="noopener">${WHATSAPP_SVG} Abrir WhatsApp</a>
        </section>
        <section class="orden-resumen">
          <h2>Resumen del pedido</h2>
          ${productos}
          <div class="orden-fila"><span>Entrega</span><strong>${d.direccion ? 'Envío a domicilio' : 'Recojo en tienda'}</strong></div>
          <div class="orden-fila orden-total"><strong>Total de productos</strong><b>${total}</b></div>
          <p>${d.direccion ? 'El envío se cotiza aparte. ' : ''}La tienda confirmará la disponibilidad, el pago y la entrega por WhatsApp.</p>
        </section>
      </div>
      <a class="orden-inicio" href="index.html">← &nbsp; Volver al inicio</a>`;
    guardarCarrito([]);
    carrito = [];
    zona.querySelector('h1').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
    document.getElementById('descargar-pedido').click();
  });
}
