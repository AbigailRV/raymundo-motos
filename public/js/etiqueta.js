// El mismo contraste en la vista previa del panel y en la tienda.
function insigniaProducto(etiqueta) {
  if (!etiqueta?.texto || !/^#[0-9a-f]{6}$/i.test(etiqueta.color)) return '';
  const [r,g,b] = etiqueta.color.slice(1).match(/../g).map(hex => {
    const c = parseInt(hex,16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  const luminancia = .2126*r + .7152*g + .0722*b;
  const chip = document.createElement('span');
  chip.className = 'etiqueta-producto';
  chip.style.backgroundColor = etiqueta.color;
  chip.style.color = luminancia > .179 ? '#000' : '#fff';
  chip.textContent = etiqueta.texto;
  return chip.outerHTML;
}

function porcentajeOferta(anterior, oferta) {
  if (!(anterior > oferta && oferta > 0)) return '';
  const descuento = 100 * (anterior - oferta) / anterior;
  if (descuento < .1) return '<0.1%';
  if (descuento > 99.9) return '>99.9%';
  return Number(descuento.toFixed(1)) + '%';
}

function cintaProducto(etiqueta) {
  const insignia = insigniaProducto(etiqueta);
  if (!insignia) return '';
  const largo = etiqueta.texto.length > 12 ? ' cinta-larga' : '';
  return '<span class="cinta-producto'+largo+'">'+insignia+'</span>';
}

function precioProducto(producto) {
  const porcentaje = porcentajeOferta(producto.precioAnterior,producto.precio);
  if (!porcentaje) return soles(producto.precio);
  return '<span class="precio-previo"><del aria-label="Precio anterior">'+soles(producto.precioAnterior)+'</del>'+
    '<span class="descuento" aria-label="Descuento">'+porcentaje.replace('<','&lt;')+' dto.</span></span>'+
    '<strong class="precio-oferta">'+soles(producto.precio)+'</strong>';
}
