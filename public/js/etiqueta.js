const estilosCinta={
  archivo:'font-family:Archivo,sans-serif;font-weight:850',
  deportiva:'font-family:Archivo,sans-serif;font-weight:900;font-style:italic;font-stretch:80%',
  clasica:'font-family:Georgia,"Times New Roman",serif;font-weight:700',
  mono:'font-family:"Courier New",monospace;font-weight:700'
};
function luminanciaEtiqueta(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(par=>{
    const c=parseInt(par,16)/255;
    return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b;
}
function colorAutomatico(hex){
  return luminanciaEtiqueta(hex)>.179?'#000000':'#ffffff';
}
function insigniaProducto(etiqueta) {
  if (!etiqueta?.texto || !/^#[0-9a-f]{6}$/i.test(etiqueta.color)) return '';
  const chip = document.createElement('span');
  chip.className = 'etiqueta-producto';
  chip.style.cssText=estilosCinta[etiqueta.fuente]||estilosCinta.archivo;
  chip.style.backgroundColor = etiqueta.color;
  chip.style.color = etiqueta.colorTexto||colorAutomatico(etiqueta.color);
  chip.textContent = etiqueta.texto;
  return chip.outerHTML;
}

// Cada línea ocupa una zona segura dentro de la diagonal, incluso con fuentes anchas.
function cintaProducto(etiqueta) {
  if(!etiqueta?.texto)return '';
  const letras=Array.from(etiqueta.texto.toUpperCase().trim().replace(/\s+/g,' '));
  let lineas=[letras.join('')];
  if(letras.length>11){
    const mitad=Math.ceil(letras.length/2);
    const espacios=letras.map((c,i)=>c===' '?i:0).filter(i=>i&&Math.abs(i-mitad)<=4);
    const corte=espacios.sort((a,b)=>Math.abs(a-mitad)-Math.abs(b-mitad))[0]||mitad;
    lineas=[letras.slice(0,corte).join(''),letras.slice(corte).join('').trim()];
  }
  const cinta=document.createElement('span');
  cinta.className='cinta-producto';
  cinta.setAttribute('role','img');
  cinta.setAttribute('aria-label',etiqueta.texto);
  cinta.style.cssText=estilosCinta[etiqueta.fuente]||estilosCinta.archivo;
  cinta.style.color=etiqueta.colorTexto||colorAutomatico(etiqueta.color);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 128 128');
  svg.setAttribute('aria-hidden','true');
  const banda=document.createElementNS(svg.namespaceURI,'path');
  banda.setAttribute('d','M0 0H60L128 68V128Z');
  banda.setAttribute('fill',etiqueta.color);
  svg.append(banda);
  lineas.forEach((linea,i)=>{
    const texto=document.createElementNS(svg.namespaceURI,'text');
    const doble=lineas.length===2;
    texto.setAttribute('transform','translate(79 49) rotate(45)');
    texto.setAttribute('text-anchor','middle');
    texto.setAttribute('fill','currentColor');
    texto.setAttribute('y',doble?(i?13:-3):6);
    texto.setAttribute('font-size',doble?14:18);
    texto.setAttribute('lengthAdjust','spacingAndGlyphs');
    texto.setAttribute('textLength',Math.min(doble?(i?118:92):109,linea.length*(doble?10:13)));
    texto.textContent=linea;
    svg.append(texto);
  });
  cinta.append(svg);
  return cinta.outerHTML;
}

function porcentajeOferta(anterior, oferta) {
  if (!(anterior > oferta && oferta > 0)) return '';
  const descuento = 100 * (anterior - oferta) / anterior;
  if (descuento < .1) return '<0.1%';
  if (descuento > 99.9) return '>99.9%';
  return Number(descuento.toFixed(1)) + '%';
}

function precioProducto(producto) {
  const porcentaje = porcentajeOferta(producto.precioAnterior,producto.precio);
  if (!porcentaje) return soles(producto.precio);
  return '<span class="precio-previo"><del aria-label="Precio anterior">'+soles(producto.precioAnterior)+'</del>'+
    '<span class="descuento" aria-label="Descuento">'+porcentaje.replace('<','&lt;')+' dto.</span></span>'+
    '<strong class="precio-oferta">'+soles(producto.precio)+'</strong>';
}
