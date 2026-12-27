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
