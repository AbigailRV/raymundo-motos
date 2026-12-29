import {randomUUID} from 'node:crypto';
export function modificar(estado,data) {
  let {marcas,banners,version}=estado;
  const archivos=[];
  function persistir(copia){marcas=copia;version=randomUUID();}
const falla=(mensaje,status=400)=>{throw Object.assign(new Error(mensaje),{status})};
function campo(valor,max=90){
  if(typeof valor!=='string'||!valor.trim()||valor.length>max) falla('Revisa los campos vacíos o demasiado largos.');
  return valor.trim();
}
function mover(lista,indice,paso){
  if(![1,-1].includes(paso)||!lista[indice+paso])falla('Posición no válida.');
  const [elemento]=lista.splice(indice,1);
  lista.splice(indice+paso,0,elemento);
}
function guardarBanner(data){
  const lista=structuredClone(banners);
  const indice=lista.findIndex(b=>b.id===data.id);
  if(data.id&&indice<0)falla('Banner no encontrado.');
  const actual=lista[indice];
  if(data.operacion==='mover'&&actual)mover(lista,indice,data.paso);
  else if(data.operacion==='eliminar'&&actual)lista.splice(indice,1);
  else if(data.operacion==='visibilidad'&&actual)actual.oculto=!actual.oculto;
  else{
    const nombre=campo(data.nombre,130);
    let img=actual?.img;
    if(!actual||data.img){
      const bytes=imagenJpeg(data.img,4000000);
      img='/api/tienda?op=imagen&folder=tienda&image=subida-'+randomUUID()+'.jpg';
      archivos.push([img,bytes]);
    }
    const banner={nombre,img,oculto:!!data.oculto,id:actual?.id||randomUUID()};
    if(actual)lista[indice]=banner;
    else lista.unshift(banner);
  }
  if(!lista.some(b=>!b.oculto))falla('Deja al menos un banner visible. Activa otro antes de continuar.');
  banners=lista;
  version=randomUUID();
}
function gestionar(copia,data){
  const esMarca=data.accion==='gestionar-marca';
  const marca=copia.find(m=>m.id===data.marca);
  if(!marca)falla('Marca no encontrada.');
  const lista=esMarca?copia:marca.productos;
  const indice=lista.findIndex(item=>item.id===data.id);
  if(indice<0||(esMarca&&marca.id!==data.id))falla('No se encontró el elemento.');
  if(data.operacion==='visibilidad'){
    if(typeof data.oculto!=='boolean')falla('Visibilidad no válida.');
    lista[indice].oculto=data.oculto;
  }else if(data.operacion==='eliminar'){
    if(data.confirmar!==true)falla('Confirma la eliminación.');
    if(esMarca&&data.modelos!==marca.productos.length)falla('Verifica la cantidad de modelos antes de eliminar la marca.');
    lista.splice(indice,1);
    if(esMarca)copia.slice().sort((a,b)=>(a.orden??0)-(b.orden??0)).forEach((m,i)=>m.orden=i);
  }else falla('Acción no válida.');
  persistir(copia);
}
function guardar(data){
  if(data.version!==version) falla('El catálogo cambió. Recarga antes de editar.',409);
  if(data.accion==='banner')return guardarBanner(data);
  const copia=structuredClone(marcas);
  if(['gestionar-marca','gestionar-modelo'].includes(data.accion))return gestionar(copia,data);
  if(data.accion==='carrusel'){
    const lista=copia.slice().sort((a,b)=>(a.orden??0)-(b.orden??0));
    const indice=lista.findIndex(m=>m.id===data.id);
    if(indice<0)falla('Marca no encontrada.');
    if(data.paso)mover(lista,indice,data.paso);
    else lista[indice].carrusel=lista[indice].carrusel===false;
    lista.forEach((m,i)=>m.orden=i);
    return persistir(copia);
  }
  if(data.accion==='marca'){
    const nombre=campo(data.nombre,50).replace(/\s+/g,' ');
    const normalizar=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    if(!normalizar(nombre)) falla('Escribe un nombre de marca válido.');
    if(copia.some(m=>normalizar(m.nombre)===normalizar(nombre)||normalizar(m.id)===normalizar(nombre))) falla('Esa marca ya existe.');
    const logo='/api/tienda?op=imagen&folder=marcas&image=panel-subida-'+randomUUID()+'.jpg';
    archivos.push([logo,imagenJpeg(data.logo)]);
    copia.push({id:'marca-'+randomUUID(),nombre,logo,creada:true,orden:copia.length,carrusel:data.carrusel!==false,productos:[]});
    copia.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  }else guardarProducto(copia,data);
  persistir(copia);
}
function imagenJpeg(img,max=1500000){
  if(typeof img!=='string'||!img.startsWith('data:image/jpeg;base64,')) falla('Selecciona una imagen válida.');
  const bytes=Buffer.from(img.slice(23),'base64');
  if(bytes.length<4||bytes.length>max||bytes.readUIntBE(0,3)!==0xffd8ff) falla('La imagen no es válida o es muy grande.');
  return bytes;
}
function actualizarEtiqueta(producto,etiqueta){
  if(etiqueta===undefined)return;
  if(etiqueta===null){delete producto.etiqueta;return}
  const texto=campo(etiqueta.texto,28);
  if(typeof etiqueta.color!=='string'||!/^#[a-f0-9]{6}$/i.test(etiqueta.color))falla('Elige un color para la etiqueta.');
  const {fuente,colorTexto}=etiqueta;
  if(fuente!==undefined&&!['archivo','deportiva','clasica','mono'].includes(fuente))falla('Elige una tipografía válida.');
  if(colorTexto!==undefined&&(typeof colorTexto!=='string'||!/^#[a-f0-9]{6}$/i.test(colorTexto)))falla('Elige un color de texto válido.');
  producto.etiqueta={texto,color:etiqueta.color};
  if(fuente)producto.etiqueta.fuente=fuente;
  if(colorTexto)producto.etiqueta.colorTexto=colorTexto;
}
function aplicarOferta(producto,data,soloEtiqueta=false){
  const anterior=data.precioAnterior;
  if(anterior==null){
    if(soloEtiqueta&&producto.precioAnterior)producto.precio=producto.precioAnterior;
    delete producto.precioAnterior;
    return;
  }
  if(!/^promoci[oó]n$/i.test(producto.etiqueta?.texto||''))falla('Elige la etiqueta Promoción.');
  if(!Number.isInteger(anterior)||anterior>9999999||!Number.isInteger(data.precio)||data.precio<1||data.precio>=anterior)
    falla('El precio de oferta debe ser positivo y menor que el anterior. Usa soles enteros.');
  producto.precioAnterior=anterior;
  producto.precio=data.precio;
}
function guardarProducto(copia,data){
  const marca=copia.find(m=>m.id===data.marca);
  if(!marca) falla('Selecciona una marca.');
  const previo=marca.productos.find(p=>p.id===data.id);
  if(data.id&&!previo) falla('Modelo no encontrado.');
  if(data.accion==='etiqueta'){
    if(!previo)falla('Modelo no encontrado.');
    actualizarEtiqueta(previo,data.etiqueta);
    aplicarOferta(previo,data,true);
    return;
  }
  if(data.accion==='precio'&&previo){
    if(!Number.isInteger(data.precio)||data.precio<1||data.precio>9999999) falla('Precio inválido.');
    if(previo.precioAnterior&&data.precio>=previo.precioAnterior)falla('El precio de oferta debe ser menor que el anterior.');
    previo.precio=data.precio;
  }
  else {
    const nombre=campo(data.nombre);
    if(marca.productos.some(p=>p!==previo&&p.nombre.trim().toLowerCase()===nombre.toLowerCase())) falla('Ya existe ese modelo en la marca.');
    if(!Number.isInteger(data.precio)||data.precio<1||data.precio>9999999) falla('Indica un precio válido en soles enteros.');
    if(!['combustion','electrica'].includes(data.tipo)) falla('Selecciona el tipo.');
    if(!Array.isArray(data.specs)||data.specs.length>100) falla('Revisa las especificaciones.');
    const specs=data.specs.map(([k,v])=>[campo(k,120),campo(v,600)]);
    if(!Array.isArray(data.colores)||!data.colores.length||data.colores.length>12) falla('Usa entre 1 y 12 colores.');
    const fotos=[];
    function fotoModelo(src){
      if(typeof src==='string'&&src&&previo?.colores.some(x=>x.img===src||x.original===src||x.respaldo?.img===src))return src;
      const bytes=imagenJpeg(src);
      const img='/api/tienda?op=imagen&folder=motos&image=subida-'+randomUUID()+'.jpg';
      fotos.push([img,bytes]);
      return img;
    }
    const colores=data.colores.map((c,i)=>{
      if(!/^#[0-9a-f]{6}$/i.test(c.hex)||typeof c.hex!=='string') falla('Revisa el color.');
      const color={nombre:campo(c.nombre,60),hex:c.hex,img:fotoModelo(c.img),automatica:c.automatica===true};
      if(color.automatica&&(i===0||c.original))color.original=fotoModelo(c.original);
      if(c.manual===true&&!color.automatica)color.manual=true;
      if(c.respaldo){
        const {orden,img}=c.respaldo;
        if(!Number.isSafeInteger(orden)||orden<0||orden>=12)falla('Revisa el orden de las fotos.');
        color.respaldo={orden};
        if(img)color.respaldo.img=img===true?color.img:fotoModelo(img);
      }
      return color;
    });
    if(new Set(colores.map(c=>c.hex.toLowerCase())).size!==colores.length) falla('Usa un tono distinto para cada variante.');
    const producto={nombre,precio:data.precio,tipo:data.tipo,colores,specs,oculto:!!data.oculto};
    if(previo) Object.assign(previo,producto);
    else marca.productos.unshift({...producto,id:randomUUID(),fotos:[]});
    const guardado=previo||marca.productos[0];
    actualizarEtiqueta(guardado,data.etiqueta);
    aplicarOferta(guardado,data);
    for(const [ruta,bytes] of fotos) archivos.push([ruta,bytes]);
  }
}
  guardar(data);
  return {marcas,banners,version,archivos};
}
