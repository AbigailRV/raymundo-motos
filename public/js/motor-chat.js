const web='https://raymundo-motos.vercel.app';
const catalogo=web+'/marca.html';
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const compacto=s=>normal(s).replaceAll(' ','');
const soles=p=>'S/ '+p.precio.toLocaleString('en-US');
const ejemplos={
  horario:['a que hora atienden','horarios de atencion','cuando abren','abren los domingos','a que hora cierran','estan abiertos hoy'],
  direccion:['donde estan ubicados','donde queda la tienda','como llego','me pasan la direccion','ubicacion del local','mandame el mapa'],
  pago:['como puedo pagar','medios de pago','aceptan tarjetas','formas de pago','puedo pagar con tarjeta'],
  compra:['como comprar una moto','quiero hacer un pedido','pasos para comprar','como hago mi pedido'],
  catalogo:['ver motos','quiero ver modelos','que motos tienen','catalogo de motos','lista de precios','busco una moto','muestrame las opciones'],
  saludo:['hola','buen dia','buenas tardes','buenas noches','buenas','saludos','hola que tal','hola quiero informacion'],
  gracias:['gracias','muchas gracias','ok gracias']
};
// Clasificación por similitud de trigramas con ejemplos de atención de la tienda.
function rasgos(s){
  const x=' '+s+' ';
  return new Set(Array.from({length:x.length-2},(_,i)=>x.slice(i,i+3)));
}
const entrenamiento=Object.entries(ejemplos).flatMap(([tipo,frases])=>frases.map(s=>[tipo,rasgos(s)]));
function intencion(texto){
  const x=rasgos(texto);
  let tipo='',max=.52;
  for(const [k,y] of entrenamiento){
    const score=[...y].filter(t=>x.has(t)).length/Math.sqrt(x.size*y.size);
    if(score>max){max=score;tipo=k}
  }
  return tipo;
}
function rangoPrecio(mensaje){
  const s=mensaje.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/\b(un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) mil\b/g,(_,n)=>1000*('0 un dos tres cuatro cinco seis siete ocho nueve diez'.split(' ').indexOf(n)))
    .replace(/\b(\d{1,2})\s*(mil|k)\b/g,(_,n)=>1000*Number(n)).replace(/\bmil\b/g,'1000');
  const montos=[];
  for(const m of s.matchAll(/\b(\d{1,3}[., ]\d{3}|\d{3,6})(?:[.,]00)?\b/g)){
    const antes=s.slice(0,m.index),despues=s.slice(m.index+m[0].length);
    if(/^\s*(cc|cm3|w|watts|kg|km|rpm|hp|v|ah|cilindros)\b/.test(despues))continue;
    const n=Number(m[1].replace(/\D/g,''));
    const dinero=/(?:s\/\.?|precios?(?: de| por)?|tengo|cuento con|hasta|desde|entre|soles|presupuesto(?: de)?|menos de|mas de|maximo|alrededor de|por)\s*$/.test(antes)||/^\s*(soles|lucas)\b/.test(despues);
    if(!dinero&&n>=1990&&n<=2035&&/a[nñ]o|modelo|version/.test(antes))continue;
    if(dinero||n>=1000||montos.length)montos.push(n);
  }
  if(!montos.length)return null;
  if(montos.length>1&&/\b(entre|desde|de)\b/.test(s))return [Math.min(...montos),Math.max(...montos)];
  if(/\b(desde|mas de|a partir de)\b/.test(s))return [montos[0]+(/mas de/.test(s)?1:0),Infinity];
  return [0,montos[0]-(/menos de/.test(s)?1:0)];
}
export function responderMoto(mensaje,marcas,anterior=''){
  const t=normal(mensaje),q=compacto(t),clase=intencion(t);
  const decir=(texto,modelo='',pausa=false)=>({texto,modelo,pausa});
  if(/\b(asesor|asesora|vendedor|persona|humano|reclamo|queja|devolucion|no me escriban|no me respondas|stop|baja)\b/.test(t))
    return decir('Soy el asistente virtual de Raymundo Motos. Pausaré mis respuestas en este chat por 24 horas para que puedas hablar con el equipo. Atendemos todos los días de 9 a. m. a 10 p. m.','','humano');
  if(/\b(mi orden|pedido n|hice el pedido|comprobante|ya pague|transferencia realizada|mi pago|adjunto|deposito realizado)\b/.test(t))
    return decir('El equipo debe revisar tu pedido personalmente. Por seguridad, no envíes contraseñas ni códigos. Dejaré el chat al equipo por 24 horas.','','humano');
  if(/\b(credito|cuotas|financiamiento|yape|plin|garantia|delivery|envio|envios|descuento|mayoreo)\b/.test(t))
    return decir('Para confirmar esas condiciones con la tienda, escribe *asesor*. No puedo confirmar pagos, entregas ni promociones.');
  const info=[];
  if(clase==='direccion'||/\b(direccion|ubicacion|donde estan|mapa|donde quedan|como llegar)\b/.test(t))info.push('Estamos en Calle Héroes de la Breña 389, Jauja, Junín.\n'+web+'/#tienda');
  if(clase==='horario'||/\b(horarios?|abren|cierran|atienden|abierto)\b/.test(t))info.push('Atendemos todos los días de 9 a. m. a 10 p. m.');
  if(clase==='pago'||/\b(tarjetas?|medios de pago)\b/.test(t))info.push('Aceptamos tarjetas. El pago y la entrega se coordinan con la tienda. No envíes datos de tu tarjeta por chat.');
  if(info.length)return decir(info.join('\n\n'),anterior);
  if(clase==='compra'||/^(quiero comprar|como compro|como comprar)$/.test(t))return decir('Elige el modelo y el color, agrégalo al carrito y genera tu pedido. Envía el PDF por este chat para coordinar el pago y la entrega.\n'+web+'/como-comprar.html');
  const visibles=marcas.filter(m=>!m.oculto);
  const marca=visibles.find(m=>q.includes(compacto(m.nombre)));
  const lista=visibles.flatMap(m=>m.productos.filter(p=>!p.oculto).map(p=>({m,p})));
  const candidatas=lista.filter(({m})=>!marca||m===marca);
  const consulta=' '+t.replace(/([a-z])\s+(?=\d)/g,'$1')+' ';
  const matches=candidatas.filter(({m,p})=>{
    const nombre=normal(p.nombre).replace(normal(m.nombre),'').replace(/\b20\d{2}$/,'').trim();
    const clave=compacto(nombre);
    if(clave.length<2||!/[a-z]/.test(clave))return false;
    if(consulta.includes(' '+nombre+' ')||consulta.includes(' '+clave+' '))return true;
    const codigo=nombre.split(' ')[0];
    if(codigo.length>=3&&/\d/.test(codigo)&&consulta.includes(' '+codigo+' '))return true;
    return consulta.trim().split(' ').some((_,i,partes)=>{
      let bloque='';
      for(let j=i;j<partes.length&&bloque.length<clave.length;j++)bloque+=partes[j];
      return bloque===clave;
    });
  });
  const rango=rangoPrecio(mensaje);
  const electrica=/\belectric[ao]s?\b/.test(t);
  const gasolina=/\b(gasolina|combustion)\b/.test(t);
  const titulo=({m,p})=>compacto(p.nombre).startsWith(compacto(m.nombre))?p.nombre:m.nombre+' '+p.nombre;
  const opcion=o=>'• '+titulo(o)+' · '+soles(o.p);
  const base=candidatas.filter(({p})=>(!electrica||p.tipo==='electrica')&&(!gasolina||p.tipo==='combustion')).sort((a,b)=>a.p.precio-b.p.precio);
  const formato=n=>'S/ '+n.toLocaleString('en-US');
  if(!matches.length&&base.length&&(rango||/\b(mas (barat[ao]|economic[ao])s?|menor precio|desde cuanto|mas car[ao]s?)\b/.test(t))){
    const [min,max]=rango||[0,Infinity];
    const caras=/mas car[ao]/.test(t);
    const filtradas=base.filter(({p})=>p.precio>=min&&p.precio<=max);
    if(!filtradas.length){
      const cercana=base.reduce((a,b)=>Math.max(0,min-a.p.precio,a.p.precio-max)<=Math.max(0,min-b.p.precio,b.p.precio-max)?a:b);
      const diferencia=cercana.p.precio-max;
      if(diferencia>0&&/\b(tengo|hasta|maximo|presupuesto|menos de)\b/.test(t))
        return decir('No hay motos dentro de ese presupuesto. Los precios para tu búsqueda empiezan en '+formato(base[0].p.precio)+'.');
      const descripcion=base[0].p.precio>max?
        'La más económica cuesta '+formato(diferencia)+' más que tu presupuesto.':
        'Esta es la opción más cercana al rango que indicaste.';
      return decir('No tenemos motos publicadas '+(min===0?'por '+formato(max)+' o menos':'en ese rango de precios')+'. '+descripcion+'\n'+opcion(cercana)+'\n¿Quieres conocer sus características?',cercana.p.id);
    }
    const opciones=(caras?filtradas.reverse():filtradas).slice(0,rango?4:1);
    const encabezado=rango?'Encontré '+filtradas.length+(filtradas.length===1?' opción':' opciones')+' dentro de tu presupuesto.':caras?'La de mayor precio es':'Esta es la más económica del catálogo.';
    return decir([encabezado,...opciones.map(opcion),'¿Cuál te interesa?'].join('\n'),opciones[0].p.id);
  }
  if(matches.length>1&&/\b(compara|comparar|diferencia|diferencias|vs|mejor|entre|o|y)\b/.test(t)){
    const orden=matches.sort((a,b)=>a.p.precio-b.p.precio).slice(0,3);
    const diferencia=orden[1].p.precio-orden[0].p.precio;
    return decir(orden.map(o=>[opcion(o),...o.p.specs.filter(([k])=>/^(autonomia|velocidad maxima|potencia|cilindrada|bateria)$/.test(normal(k))).slice(0,3).map(([k,v])=>k+': '+v)].join('\n')).join('\n\n')+'\n'+(diferencia?titulo(orden[0])+' cuesta '+formato(diferencia)+' menos que '+titulo(orden[1])+'.':'Las dos primeras tienen el mismo precio.'),orden[0].p.id);
  }
  const seguimiento=/\b(si|esa|ese|caracteristicas|detalles|cuentame|color|colores|cuesta|precio|vale|cuanto|bateria|autonomia|motor|potencia|frenos|velocidad|cilindrada|foto|stock|ficha)\b/.test(t);
  const previa=!marca&&seguimiento&&!/\d/.test(t)&&lista.find(({p})=>p.id===anterior);
  const elegida=matches.length===1?matches[0]:!matches.length&&previa;
  if(elegida){
    const {p,m}=elegida;
    const tonos=p.colores.map(c=>c.nombre).filter(Boolean);
    const detalles=p.specs.filter(([k,v])=>v&&normal(k).split(' ').some(palabra=>palabra.length>=5&&t.includes(palabra)&&!['marca','modelo'].includes(palabra))).slice(0,3);
    if(!detalles.length&&/\b(si|esa|ese|caracteristicas|detalles|cuentame)\b/.test(t))detalles.push(...p.specs.filter(([k])=>!['Marca','Modelo'].includes(k)).slice(0,4));
    return decir(['*'+titulo(elegida)+'* · '+soles(p),tonos.length?'Colores del catálogo: '+tonos.join(', '):'',
      ...detalles.map(([k,v])=>k+': '+v),web+'/producto.html?marca='+encodeURIComponent(m.id)+'&id='+encodeURIComponent(p.id),
      'Para confirmar stock y entrega escribe *asesor*.'].filter(Boolean).join('\n'),p.id);
  }
  if(!matches.length&&/\b(stock|disponible|disponibilidad)\b/.test(t))return decir('¿Qué modelo buscas? Para confirmar el stock de tienda escribe *asesor*.');
  if(!matches.length&&/\d/.test(t)&&!rango&&!/\bb52\b/.test(t))return decir('No encontré ese modelo exacto. ¿Me indicas la marca y el nombre tal como aparecen en el catálogo?\n'+catalogo);
  if(marca||matches.length||electrica||gasolina||rango||clase==='catalogo'||/\b(catalogo|modelos|precios|economicas|baratas)\b/.test(t)){
    const opciones=(matches.length?matches:candidatas).filter(({p})=>(!electrica||p.tipo==='electrica')&&(!gasolina||p.tipo==='combustion')).sort((a,b)=>a.p.precio-b.p.precio).slice(0,4);
    if(!opciones.length)return decir('No encontré modelos publicados con esas condiciones. Puedes probar otro presupuesto o escribir *asesor*.');
    return decir(['Estas son algunas opciones del catálogo:',...opciones.map(o=>'• '+titulo(o)+' · '+soles(o.p)),catalogo+(marca?'?marca='+encodeURIComponent(marca.id):electrica?'?tipo=electrica':''),'Escribe el modelo para ver su ficha o *asesor* para confirmar disponibilidad.'].join('\n'));
  }
  if(clase==='gracias')return decir('¡Gracias por escribir a Raymundo Motos!',anterior);
  return decir('¡Hola! Soy el asistente virtual de Raymundo Motos. Puedo ayudarte con precios, colores, horarios y ubicación. ¿Qué modelo o presupuesto tienes en mente?\n\n'+catalogo+'\nPara hablar con el equipo escribe *asesor*.',anterior);
}
