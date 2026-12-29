const el=id=>document.getElementById(id);
const login=el('login'),modal=el('modal'),campos=el('campos'),editor=el('editor');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
let marcas=[],banners=[],version,temporizador,accion;
function avisar(m){
  clearTimeout(temporizador);
  el('aviso').textContent=m;
  el('aviso').hidden=false;
  temporizador=setTimeout(()=>el('aviso').hidden=true,4400);
}
function acceso(activo){
  login.hidden=activo;
  el('confirmacion-clave').hidden=true;
  for(const id of ['clave','salir','lista']) el(id).hidden=!activo;
  if(!activo){modal.close();login.reset();marcas=[];el('filas').replaceChildren()}
}
async function api(ruta,data={}){
  const body=JSON.stringify(data);
  if(new Blob([body]).size>4400000) throw Error('Guarda menos fotos a la vez. Puedes agregar más colores después.');
  const r=await fetch('/api/tienda?op='+ruta,{method:'POST',headers:{'Content-Type':'application/json'},body});
  if(r.status===401) acceso(false);
  if(!r.headers.get('content-type')?.includes('application/json')) throw Error('Abre el panel desde el servidor de la tienda.');
  const json=await r.json();
  if(!r.ok) throw Error(json.error);
  if(ruta==='clave'){
    if(json.actualizada!==true)throw Error('No se pudo confirmar el cambio. Recarga el panel e inicia sesión.');
    return;
  }
  if(ruta==='buscar-moto'||ruta==='diseno'||ruta==='logos')return json;
  if(json.marcas){
    marcas=json.marcas;banners=json.banners;version=json.version;
    const filtro=el('marca').value;
    el('marca').innerHTML='<option value="">Todas las marcas</option>'+opciones();
    el('marca').value=marcas.some(m=>m.id===filtro)?filtro:'';
    acceso(true);listar();pintarPortada();
  }
}
function opciones(){return marcas.map(m=>`<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}
function accionesTienda(m,p){
  const item=p||m;
  const datos={accion:p?'gestionar-modelo':'gestionar-marca',marca:m.id,id:item.id};
  const acciones=document.createElement('div');
  acciones.className='acciones-tienda';
  const visibilidad=document.createElement('button');
  visibilidad.textContent=item.oculto?'Mostrar':'Ocultar';
  visibilidad.onclick=async()=>{
    visibilidad.disabled=true;
    try{
      await api('guardar',{version,...datos,operacion:'visibilidad',oculto:!item.oculto});
      avisar(item.oculto?(p&&m.oculto?'Modelo habilitado. Su marca sigue oculta.':'Visible en la tienda.'):'Ocultado de la tienda.');
    }catch(e){avisar(e.message)}
    finally{visibilidad.disabled=false}
  };
  const eliminar=document.createElement('button');
  eliminar.className='borrar';
  eliminar.textContent='Eliminar';
  eliminar.onclick=()=>{
    const n=m.productos.length;
    const cantidad=n===1?'1 modelo':n+' modelos';
    const incluye=!p&&n>0;
    const nombre=esc(p?m.nombre+' · '+p.nombre:m.nombre);
    abrir(p?'¿Eliminar este modelo?':'¿Eliminar esta marca?',`
      <div class="confirmar-baja"><img src="${esc(p?p.colores[0].img:m.logo)}" alt=""><strong>${nombre}</strong></div>
      <p>${incluye?'También se eliminarán todos los modelos de la marca, incluidos los ocultos.':'Se eliminará del catálogo y del panel.'} Esta acción no se puede deshacer desde el panel.</p>
      <p>Si quieres conservar los datos, cancela y pulsa «Ocultar».</p>
      ${incluye?`<label class="linea"><input type="checkbox" required> Confirmo que quiero eliminar la marca y sus modelos (${n} en total).</label>`:''}`,async()=>{
        await api('guardar',{version,...datos,operacion:'eliminar',confirmar:true,modelos:n});
        avisar(p?'Modelo eliminado.':'Marca eliminada.');
      });
    el('guardar').textContent=p?'Eliminar modelo':incluye?'Eliminar marca y '+cantidad:'Eliminar marca';
    el('cancelar').focus();
  };
  acciones.append(visibilidad,eliminar);
  return acciones;
}
function listar(){
  const palabras=normal(el('buscar').value).split(/\s+/);
  const filas=el('filas');filas.replaceChildren();
  for(const m of marcas){
    if(el('marca').value&&m.id!==el('marca').value)continue;
    for(const p of m.productos){
      if(!palabras.every(q=>normal(m.nombre+' '+p.nombre+' '+(p.etiqueta?.texto||'')).includes(q)))continue;
      if(el('estado').value&&el('estado').value!==((p.oculto||m.oculto)?'oculto':'visible'))continue;
      const fila=document.createElement('div');fila.className='fila';
      fila.innerHTML=`<img src="${esc(p.colores[0].img)}" alt="" loading="lazy">
        <div><strong>${esc(p.nombre)}</strong><small>${esc(m.nombre)} · ${p.tipo==='electrica'?'Eléctrica':'Gasolina'}</small>
          <button class="editar-etiqueta" aria-label="Editar etiqueta de ${esc(p.nombre)}">${insigniaProducto(p.etiqueta)||'＋ Etiqueta'}</button></div>
        <span class="estado ${p.oculto||m.oculto?'estado-inactivo':''}">${m.oculto?'Marca oculta':p.oculto?'Oculto':'Visible'}</span>
        <button class="precio" aria-label="Cambiar precio de ${esc(p.nombre)}" title="Cambiar precio"><span>${p.precioAnterior?'<del>S/ '+p.precioAnterior.toLocaleString('en-US')+'</del>':''}S/ ${p.precio.toLocaleString('en-US')}</span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 21l1-5L17 3l4 4L8 20zM14 6l4 4"/></svg></button>
        <button>Editar</button>`;
      fila.querySelector('.editar-etiqueta').onclick=()=>cambiarEtiqueta(m,p);
      fila.querySelector('.precio').onclick=()=>editar(m,p,true);
      fila.lastElementChild.onclick=()=>editar(m,p);
      const editarBtn=fila.lastElementChild;
      const acciones=accionesTienda(m,p);
      acciones.prepend(editarBtn);
      fila.append(acciones);
      filas.append(fila);
    }
  }
  const n=filas.childElementCount;
  el('cuenta').textContent=n===0?(marcas.some(m=>m.id===el('marca').value&&!m.productos.length)?'Esta marca todavía no tiene modelos. Pulsa «Agregar producto» para empezar.':'No hay coincidencias. Prueba con otro nombre o filtro.'):n===1?'1 producto':n+' productos';
}
for(const id of ['buscar','marca','estado']) el(id).oninput=listar;
login.onsubmit=async e=>{
  e.preventDefault();
  try{await api('entrar',{clave:login.elements.clave.value});login.reset()}
  catch(err){avisar(err.message)}
};
el('salir').onclick=async()=>{try{await api('salir');acceso(false)}catch(e){avisar(e.message)}};
function abrir(titulo,html,guardar){
  el('guardar').textContent='Guardar cambios';
  el('titulo').textContent=titulo;
  campos.innerHTML=html;el('error').textContent='';
  accion=guardar;modal.showModal();modal.scrollTop=0;
}
el('cerrar').onclick=el('cancelar').onclick=()=>modal.close();
editor.onsubmit=async e=>{
  e.preventDefault();
  if(el('guardar').disabled)return;
  el('guardar').disabled=true;
  try{await accion();modal.close()}
  catch(err){if(modal.open)el('error').textContent=err.message;else avisar(err.message)}
  finally{el('guardar').disabled=false}
};
let cambiandoClave=false;
modal.addEventListener('cancel',e=>{if(cambiandoClave)e.preventDefault()});
modal.addEventListener('close',()=>{
  if(!modal.open && el('nueva'))campos.replaceChildren();
});
el('clave').onclick=()=>{
  abrir('Cambiar contraseña',`
    <p>Usa entre 12 y 128 caracteres. Al guardar se cerrarán todas las sesiones y podrás ingresar con la nueva contraseña.</p>
    <label>Nueva contraseña<input type="password" id="nueva" name="nueva" autocomplete="new-password" required minlength="12" maxlength="128"></label>
    <label>Repite la contraseña<input type="password" id="repetida" name="repetida" autocomplete="new-password" required maxlength="128"></label>`,async()=>{
    const clave=el('nueva').value;
    if(clave!==clave.trim())throw Error('Quita los espacios al inicio o al final de la contraseña.');
    if(clave.length<12||clave.length>128)throw Error('Usa entre 12 y 128 caracteres.');
    if(clave!==el('repetida').value)throw Error('Las contraseñas no coinciden.');
    const controles=[el('cerrar'),el('cancelar'),el('nueva'),el('repetida')];
    cambiandoClave=true;
    controles.forEach(c=>c.disabled=true);
    el('error').textContent='';
    el('guardar').textContent='Guardando…';
    try{
      await api('clave',{clave});
      acceso(false);
      const aviso=el('confirmacion-clave');
      aviso.textContent='Contraseña actualizada. Ingresa con la nueva contraseña.';
      aviso.hidden=false;
      login.elements.clave.focus();
    }finally{
      cambiandoClave=false;
      controles.forEach(c=>c.disabled=false);
      el('guardar').textContent='Guardar contraseña';
    }
  });
  el('guardar').textContent='Guardar contraseña';
};
async function foto(file,max=1200){
  if(!file||file.size>20000000)throw Error('Elige una foto de menos de 20 MB.');
  const imagen=await createImageBitmap(file);
  const escala=Math.min(1,max/Math.max(imagen.width,imagen.height));
  const lienzo=document.createElement('canvas');
  lienzo.width=Math.round(imagen.width*escala);lienzo.height=Math.round(imagen.height*escala);
  const ctx=lienzo.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,lienzo.width,lienzo.height);
  ctx.drawImage(imagen,0,0,lienzo.width,lienzo.height);imagen.close();
  return lienzo.toDataURL('image/jpeg',.88);
}
const tonos={rojo:'#d7141a',negro:'#141414',blanco:'#ffffff',azul:'#1455ba',verde:'#128043',amarillo:'#ffcc00',gris:'#888888',plata:'#c0c0c0',naranja:'#ff7514',rosado:'#f6a8bc',rosa:'#f6a8bc',morado:'#8138ab',celeste:'#65c9ed',turquesa:'#1bbeb8',vinotinto:'#78142d',guinda:'#841b39',beige:'#e7d5b9',marron:'#834c32',dorado:'#daae45',violeta:'#8b43df',fucsia:'#db147e',lila:'#b28ddd','azul marino':'#132459','verde militar':'#596342'};
function pintarMoto(imagen,destino){
  const canvas=document.createElement('canvas');
  const escala=Math.min(1,1200/Math.max(imagen.naturalWidth,imagen.naturalHeight));
  canvas.width=Math.round(imagen.naturalWidth*escala);
  canvas.height=Math.round(imagen.naturalHeight*escala);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(imagen,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
  const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  const meta=rgb(destino);
  const grises=new Uint32Array(256);
  const angulo=(r,g,b)=>Math.atan2(1.73205*(g-b),2*r-g-b);

  const limitar=x=>Math.max(0,Math.min(1,x));
  // Buscar la pintura en la foto. La detección no depende del color de destino.
  const distancia=(a,b)=>Math.PI-Math.abs(Math.PI-Math.abs(a-b));
  const bins=72,hist=new Float32Array(bins),valores=new Uint32Array(bins*256),cromas=new Uint32Array(bins*256);
  for(let i=0;i<d.length;i+=16){
    const r=d[i],g=d[i+1],b=d[i+2],v=Math.max(r,g,b),s=v-Math.min(r,g,b);
    if(s<22&&v>25&&v<244&&i>d.length*.2&&i<d.length*.7)grises[v]++;
    if(v<48||s<9)continue;
    const h=angulo(r,g,b);
    const peso=Math.min(3,s/24)*limitar((v-48)/95);
    const indice=Math.round((h+Math.PI)*bins/(2*Math.PI))%bins;
    hist[indice]+=peso;
    valores[indice*256+v]++;
    cromas[indice*256+s]++;
  }
  let pico=0,mejor=0;
  for(let j=0;j<bins;j++){
    const h=j*2*Math.PI/bins-Math.PI;
    let total=0;
    for(let k=-4;k<=4;k++)total+=(5-Math.abs(k))*hist[(j+k+bins)%bins];
    const score=total;
    if(score>mejor){mejor=score;pico=h}
  }
  function percentil(datos,q){
    const frecuencias=new Uint32Array(256);
    let total=0;
    for(let j=0;j<bins;j++){
      if(distancia(j*2*Math.PI/bins-Math.PI,pico)>.45)continue;
      for(let i=0;i<256;i++){
        const n=datos[j*256+i];
        frecuencias[i]+=n;
        total+=n;
      }
    }
    let restante=total*q;
    for(let i=0;i<256;i++)if((restante-=frecuencias[i])<0)return i;
    return 0;
  }
  const intensidad=percentil(cromas,.8),referencia=percentil(valores,.75);
  const pastel=intensidad<65;
  // Una línea de adorno de color no representa la pintura de una moto oscura.
  const oscuros=grises.subarray(0,85).reduce((a,b)=>a+b,0);
  const carroceriaOscura=oscuros>canvas.width*canvas.height*.018&&mejor<oscuros*.85;
  const pigmento=!carroceriaOscura&&mejor>canvas.width*canvas.height*.004&&intensidad>=14;
  let gris=120;
  if(!pigmento){
    let faltan=grises.reduce((a,b)=>a+b,0)*.70;
    for(let v=0;v<256;v++)if((faltan-=grises[v])<0){gris=v;break}
  }
  // Promediar la cromaticidad local para evitar manchas de compresión en pasteles.
  let suave=d;
  if(pastel&&pigmento){
    const w=canvas.width,h=canvas.height,radio=Math.min(w-1,h-1,Math.max(1,Math.round(w/400)));
    suave=new Uint8ClampedArray(d);
    const paso=new Uint8ClampedArray(d.length);
    function promediar(src,dst,lineas,largo,salto,inicio){
      for(let j=0;j<lineas;j++){
        for(let k=0;k<3;k++){
          let suma=0;
          const pos=j*inicio+k;
          for(let t=-radio;t<=radio;t++)suma+=src[pos+Math.max(0,t)*salto];
          for(let t=0;t<largo;t++){
            dst[pos+t*salto]=suma/(2*radio+1);
            suma+=src[pos+Math.min(largo-1,t+radio+1)*salto]-src[pos+Math.max(0,t-radio)*salto];
          }
        }
      }
    }
    promediar(d,paso,h,w,4,w*4);
    promediar(paso,suave,w,h,w*4,4);
  }
  let cuenta=0;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b),sat=max-min;
    let peso,luz,brillo;
    if(pigmento){
      const x=suave[i],y=suave[i+1],z=suave[i+2];
      const fuerza=Math.max(x,y,z)-Math.min(x,y,z);
      if(fuerza<4)continue;
      const delta=distancia(angulo(x,y,z),pico);
      const afinidad=pastel?limitar((.72+limitar((max-referencia)/38)*.65-delta)/.29):limitar((.69-delta)/.37);
      peso=afinidad*limitar((fuerza-4)/Math.max(7,Math.min(46,intensidad*.34)))*limitar((max-23)/42);
      if(pastel){
        // En tonos claros la luminosidad procede de la pintura, no solo del reflejo.
        const medio=Math.max(85,Math.min(229,referencia));
        luz=limitar(max/medio);
        brillo=limitar((max-medio)/(255-medio))**2.3;
      }else{
        brillo=limitar(min/255);
        luz=limitar(sat/Math.max(50,intensidad)/(1-brillo));
      }
    }else{
      // Evitar el fondo blanco y la zona inferior de las ruedas.
      const y=i/d.length,v=(min+max)/2;
      if(y<(carroceriaOscura ? .09 : .15)||y>.76||v<10||v>248||sat>36)continue;

      peso=limitar((36-sat)/24)*limitar((248-v)/14)*limitar((v-10)/18)*
        limitar(2-Math.abs(v-gris)/(gris<65?44:70));
      if(carroceriaOscura){
        // Suavizar el límite inferior para conservar ruedas, sombras y reflejos.
        peso*=limitar((.76-y)/.11)*limitar((v-12)/22)*limitar((144-v)/58);
      }
      luz=limitar(v/Math.max(55,gris));
      brillo=limitar((v-Math.max(55,gris))/Math.max(1,255-gris));
    }
    if(peso<=0)continue;
    cuenta+=peso;
    for(let k=0;k<3;k++){
      const tono=255*brillo+(1-brillo)*meta[k]*luz;
      d[i+k]+=(tono-d[i+k])*peso;
    }
  }
  if(cuenta<canvas.width*canvas.height*.001)throw Error('Revisa el tono principal o sube una foto para este color.');
  ctx.putImageData(pixels,0,0);
  return canvas.toDataURL('image/jpeg',.9);
}
function fondoClaro(img){
  const lienzo=document.createElement('canvas');
  lienzo.width=lienzo.height=40;
  const ctx=lienzo.getContext('2d');
  ctx.drawImage(img,0,0,40,40);
  const d=ctx.getImageData(0,0,40,40).data;
  let blancos=0;
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    if(x>=2&&x<38&&y>=2&&y<38)continue;
    const i=(y*40+x)*4;
    if(Math.min(d[i],d[i+1],d[i+2])>=232)blancos++;
  }
  return blancos>=228;
}
async function recortarFondo(img){
  await img.decode();
  const mini=document.createElement('canvas');
  mini.width=mini.height=320;
  const ctx=mini.getContext('2d');
  ctx.drawImage(img,0,0,320,320);
  const pixels=ctx.getImageData(0,0,320,320);
  const worker=new Worker('/ia/recorte.mjs',{type:'module'});
  let reloj,mascara;
  try{
    mascara=await new Promise((resolve,reject)=>{
      reloj=setTimeout(reject,60000);
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=reject;
      worker.postMessage(pixels.data);
    });
  }finally{
    clearTimeout(reloj);
    worker.terminate();
  }
  if(mascara?.length!==320*320)throw Error('No se obtuvo el recorte.');
  // Suavizar solo la transición. El color y el detalle salen de la foto original.
  let visibles=0;
  for(let i=0;i<mascara.length;i++){
    const t=Math.max(0,Math.min(1,(mascara[i]-.25)/.48));
    pixels.data[4*i+3]=255*t*t*(3-2*t);
    if(t>.5)visibles++;
  }
  if(visibles<mascara.length*.025||visibles>mascara.length*.96)throw Error('Recorte dudoso.');
  ctx.putImageData(pixels,0,0);
  const lienzo=document.createElement('canvas');
  lienzo.width=img.naturalWidth;lienzo.height=img.naturalHeight;
  const fondo=lienzo.getContext('2d');
  fondo.drawImage(img,0,0);
  fondo.globalCompositeOperation='destination-in';
  fondo.drawImage(mini,0,0,lienzo.width,lienzo.height);
  fondo.globalCompositeOperation='destination-over';
  fondo.fillStyle='#fff';
  fondo.fillRect(0,0,lienzo.width,lienzo.height);
  return lienzo.toDataURL('image/jpeg',.92);
}

function ordenarFotosFicha(colores,claras,elegida){
  let indice=0;
  const orden=colores.map(c=>({...c,elegida:c===elegida,clara:c.foto?claras[indice++]:false}))
    .sort((a,b)=>Number(!!b.foto)-Number(!!a.foto));
  const principal=orden.findIndex(c=>elegida?c.elegida:c.clara);
  if(principal>0)orden.unshift(...orden.splice(principal,1));
  for(const c of orden.slice(1)){
    c.compartida=!!elegida||!c.foto||(orden[0].clara&&!c.clara)||c.foto===orden[0].foto;
  }
  return orden;
}
function compartirPrincipal(){
  const [base,...filas]=el('variantes').children;
  if(!base.fuente.hasAttribute('src')){
    el('error').textContent='Primero sube la foto principal.';
    return;
  }
  for(const fila of filas){
    fila.compartida=true;
    const recorte=fila.querySelector('.fondo-foto');
    if(recorte)recorte.hidden=true;
    fila.automatica=true;
    fila.querySelector('[type=checkbox]').checked=false;
    fila.generar(base);
  }
}
function actualizarVariantes(nuevaFoto=true){
  const lista=el('variantes');
  for(const fila of lista.children){
    if(!fila.automatica)continue;
    const tono=fila.querySelector('[type=color]');
    if((nuevaFoto&&fila.compartida)||fila===lista.firstElementChild||!tono.validity.valid||
       tono.value===lista.firstElementChild.querySelector('[type=color]').value)fila.generar(lista.firstElementChild);
  }
}
function variante(c={}){
  const lista=el('variantes'),principal=!lista.children.length;
  const div=document.createElement('div');div.className='variante';
  div.compartida=!principal&&(c.compartida||(!c.original&&(c.automatica||!c.img)));
  div.automatica=!!div.compartida||!c.img||!!c.automatica;
  div.fuente=document.createElement('img');
  // Las variantes creadas sin foto propia comparten la fuente principal.
  if(c.original)div.fuente.src=c.original;
  else if(c.img&&(principal||!c.automatica))div.fuente.src=c.img;
  div.innerHTML=`<div><img alt="Vista previa" ${c.img?'src="'+esc(c.img)+'"':'hidden'}>
    <label class="subir"><span>${principal?'Foto principal':'Subir foto'}</span><input type="file" accept="image/jpeg,image/png,image/webp" ${principal&&!c.img?'required':''}></label></div>
    <label>Color<input maxlength="60" placeholder="Ej. Rojo" value="${esc(c.nombre===''?'Original':c.nombre??'')}" required></label>
    <label>Tono<input type="color" value="${c.hex||'#d7141a'}"></label><button type="button">Quitar</button>
    <small role="status"></small>`;
  const archivo=div.querySelector('input'),img=div.querySelector('img');
  const tono=div.querySelector('[type=color]'),nombre=div.querySelector('input:not([type])'),estado=div.querySelector('small');
  const opcion=document.createElement('label');
  opcion.className='linea';
  opcion.style.gridColumn='1/-1';
  opcion.innerHTML='<input type="checkbox"> Usar la foto original sin cambiar el color';
  div.append(opcion);
  opcion.hidden=!principal&&!div.fuente.hasAttribute('src');
  const sinCambios=opcion.querySelector('input');
  sinCambios.checked=c.manual===true;
  sinCambios.onchange=()=>cambiar();
  let revision=0;
  div.generar=async base=>{
    const turno=++revision;
    let original=div.compartida?base.fuente:div.fuente;
    const desde=base.querySelector('[type=color]').value;
    img.hidden=true;img.removeAttribute('src');
    const aviso=texto=>{estado.textContent=texto;tono.setCustomValidity(texto)};
    if(!original.hasAttribute('src'))return aviso('Primero sube la foto principal.');
    if(div!==base&&desde===tono.value)return aviso('Elige un tono distinto al principal.');
    aviso('Generando vista previa…');
    try{
      await original.decode();
      if(turno!==revision||!div.isConnected)return;
      // Las fichas anteriores pueden tener una foto de galería con fondo propio.
      if(div!==base&&!div.compartida&&!fondoClaro(original)&&base.fuente.hasAttribute('src')){
        await base.fuente.decode();
        if(turno!==revision||!div.isConnected)return;
        if(fondoClaro(base.fuente)){
          div.compartida=true;
          original=base.fuente;
        }
      }
      img.src=pintarMoto(original,tono.value);
      img.hidden=false;tono.setCustomValidity('');
      estado.textContent='Color simulado · Revisa la foto antes de guardar.';
    }catch(e){
      if(turno===revision)aviso(e.message.startsWith('Revisa')?e.message:'No se pudo generar. Sube una foto de este color.');
    }
  };
  function cambiar(nuevaFoto=false){
    div.automatica=!sinCambios.checked;
    if(!div.automatica){
      div.compartida=false;div.cancelar();recorte.hidden=false;
      if(div.fuente.hasAttribute('src')){img.src=div.fuente.getAttribute('src');img.hidden=false}
    }
    if(div===lista.firstElementChild)actualizarVariantes(nuevaFoto);
    else if(div.automatica)div.generar(lista.firstElementChild);
  }
  nombre.oninput=()=>{
    const valor=normal(nombre.value);
    if(Object.hasOwn(tonos,valor)){
      tono.value=tonos[valor];sinCambios.checked=false;cambiar();
    }
  };
  tono.oninput=()=>{
    sinCambios.checked=false;
    const conocido=Object.keys(tonos).find(k=>tonos[k]===tono.value);
    if(!nombre.value.trim()||Object.hasOwn(tonos,normal(nombre.value)))nombre.value=conocido?conocido[0].toUpperCase()+conocido.slice(1):'';
    nombre.placeholder=nombre.value?'Ej. Rojo':'Nombre del color';
    cambiar();
  };
  const recorte=document.createElement('button');
  recorte.type='button';recorte.className='fondo-foto';
  recorte.textContent='Quitar fondo con IA';
  recorte.hidden=!div.fuente.hasAttribute('src')||div.compartida;
  div.append(recorte);
  let carga=0,anterior;
  function aplicarFoto(src,nueva){
    revision++;
    div.fuente.src=src;
    img.src=src;img.hidden=false;
    tono.setCustomValidity('');archivo.required=false;
    opcion.hidden=false;
    if(nueva){
      div.compartida=false;
      sinCambios.checked=div!==lista.firstElementChild;
      cambiar();
      if(div===lista.firstElementChild)compartirPrincipal();
    }else if(div===lista.firstElementChild)actualizarVariantes();
    else if(div.automatica)div.generar(lista.firstElementChild);
  }
  async function prepararFoto(file,forzar=false){
    const turno=++carga;
    const fuente=div.fuente.getAttribute('src');
    const vigente=()=>turno===carga&&div.isConnected&&(!div.compartida||file);
    recorte.disabled=true;
    archivo.setCustomValidity('Espera a que termine el procesamiento de la foto.');
    try{
      const src=file?await foto(file):fuente;
      if(!vigente()||!src)return;
      const original=new Image();
      original.src=src;
      await original.decode();
      if(!vigente())return;
      let limpia=src;
      const necesita=forzar||!fondoClaro(original);
      if(necesita){
        estado.textContent='Quitando el fondo con IA…';
        try{limpia=await recortarFondo(original)}
        catch{
          if(!vigente())return;
          if(file)aplicarFoto(src,true);
          anterior=null;recorte.hidden=false;recorte.textContent='Reintentar recorte con IA';
          estado.textContent='No se pudo recortar. Se conserva la foto original.';
          return;
        }
      }
      if(!vigente()||(!necesita&&!file))return;
      anterior=necesita?src:null;
      recorte.hidden=false;
      recorte.textContent=anterior?'Deshacer recorte':'Quitar fondo con IA';
      estado.textContent=anterior?'Fondo blanco generado. Revisa la foto antes de guardar.':'';
      aplicarFoto(limpia,!!file);
    }catch{
      if(vigente())estado.textContent='No se pudo leer la foto. Revisa el archivo.';
    }finally{
      if(turno===carga){
        recorte.disabled=false;
        archivo.setCustomValidity('');
        if(file)archivo.value='';
      }
    }
  }
  recorte.onclick=()=>{
    if(anterior){
      const src=anterior;anterior=null;
      recorte.textContent='Quitar fondo con IA';estado.textContent='';
      aplicarFoto(src,false);
    }else prepararFoto(null,true);
  };
  div.revisarFondo=()=>{
    if(!carga&&!div.compartida&&div.fuente.hasAttribute('src'))return prepararFoto(null);
  };
  archivo.onchange=()=>{
    const file=archivo.files[0];
    if(file)return prepararFoto(file);
  };
  div.querySelector('button').onclick=()=>{
    if(lista.childElementCount===1){el('error').textContent='Conserva al menos un color con su foto.';return}
    const primera=div===lista.firstElementChild;
    div.remove();
    if(primera){
      const base=lista.firstElementChild;
      if(base.compartida)base.fuente=div.fuente;
      base.compartida=false;
      base.cancelar();
      base.querySelector('.linea').hidden=false;
      base.querySelector('.fondo-foto').hidden=!base.fuente.hasAttribute('src');
      base.querySelector('.subir span').textContent='Foto principal';
      base.querySelector('input').required=!base.fuente.hasAttribute('src');
      actualizarVariantes();
    }
  };
  const promover=document.createElement('button');
  promover.type='button';promover.className='elegir-principal';
  promover.textContent='Usar como principal para todos los colores';
  promover.onclick=()=>{
    const base=lista.firstElementChild;
    if(base===div)return;
    if(lista.querySelector('.fondo-foto:disabled'))return avisar('Espera a que termine el procesamiento de las fotos.');
    if(!div.fuente.hasAttribute('src')){
      if(!base.fuente.hasAttribute('src'))return avisar('Primero sube una foto.');
      div.fuente.src=base.fuente.getAttribute('src');
    }
    div.compartida=false;
    lista.prepend(div);
    base.querySelector('.subir span').textContent='Subir foto';
    base.querySelector('[type=file]').required=false;
    div.querySelector('.subir span').textContent='Foto principal';
    archivo.required=false;
    opcion.hidden=false;recorte.hidden=false;
    if(div.automatica)div.generar(div);
    compartirPrincipal();
    div.scrollIntoView({block:'nearest'});
  };
  div.append(promover);
  div.cancelar=()=>{revision++;tono.setCustomValidity('');estado.textContent=''};
  lista.append(div);
  if(div.automatica&&(!principal||c.img)){
    if(c.img&&!c.compartida)estado.textContent='Color simulado';
    else {div.generar(lista.firstElementChild);if(!c.nombre)nombre.focus()}
  }
}
function prepararResumen(){
  const entrada=el('resumen-moto'),mensaje=el('resultado-resumen'),deshacer=el('deshacer-resumen');
  const leer=()=>[...el('detalles').children].map(f=>[...f.querySelectorAll('input')].map(i=>i.value));
  const mostrar=filas=>{el('detalles').replaceChildren();filas.forEach(detalle)};
  let anterior;
  el('extraer-resumen').onclick=()=>{
    if(!entrada.value.trim()){mensaje.textContent='Pega la descripción de la moto para empezar.';entrada.focus();return}
    const {filas,pendientes}=extraerFicha(entrada.value,marcas);
    if(!filas.length){mensaje.textContent='No reconocí características. Prueba con datos como «motor de 150 cc, frenos de disco».';return}
    const actual=leer(),nuevas=actual.map(f=>f.slice()).filter(([k,v])=>k.trim()||v.trim());
    let cambios=0;
    for(const [nombre,valor] of filas){
      const fila=nuevas.find(([k])=>normal(k)===normal(nombre));
      if(fila&&normal(fila[1])===normal(valor))continue;
      if(fila)fila[1]=valor;
      else nuevas.push([nombre,valor]);
      cambios++;
    }
    if(nuevas.length>100){mensaje.textContent='La ficha admite hasta 100 características. Acorta el resumen.';return}
    if(cambios){
      anterior=actual;mostrar(nuevas);deshacer.hidden=false;
    }
    mensaje.textContent=(cambios?'Campos completados o actualizados ('+cambios+'). Revisa los valores antes de guardar.':'Los datos reconocidos ya están en la ficha.')+
      (pendientes.length?' Revisa estos fragmentos sin asignar → '+pendientes.join(' · '):'');
  };
  deshacer.onclick=()=>{mostrar(anterior);deshacer.hidden=true;mensaje.textContent='Se restauraron los campos anteriores.'};
  el('detalles').addEventListener('input',()=>deshacer.hidden=true);
  el('detalles').addEventListener('click',e=>{if(e.target.closest('button'))deshacer.hidden=true});
  el('mas').onclick=()=>{deshacer.hidden=true;detalle()};
}
function detalle([k='',v='']=[]){
  const div=document.createElement('div');div.className='detalle';
  div.innerHTML=`<input placeholder="Ej. Motor" aria-label="Característica" value="${esc(k)}" required maxlength="120"><input placeholder="Ej. 150 cc" aria-label="Valor" value="${esc(v)}" required maxlength="600"><button type="button">Quitar</button>`;
  div.lastChild.onclick=()=>div.remove();
  el('detalles').append(div);
}
function iniciarBusqueda(){
  const entrada=el('buscar-moto'),boton=el('buscar-web'),resultados=el('coincidencias'),info=el('aviso-web');
  const vigente=()=>entrada.isConnected&&modal.open;
  let turno=0;
  function invalidar(){turno++;resultados.replaceChildren();info.textContent='';boton.disabled=false}
  entrada.oninput=invalidar;
  entrada.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();boton.click()}};
  boton.onclick=async()=>{
    invalidar();
    const consulta=entrada.value.trim(),id=turno;
    if(consulta.length<2){info.textContent='Escribe la marca y el modelo.';entrada.focus();return}
    boton.disabled=true;info.textContent='Buscando en la web oficial y otros catálogos…';
    try{
      const compacta=s=>normal(s).replace(/[^a-z0-9]/g,'');
      const indicada=marcas.filter(m=>compacta(consulta).replace(/^motos/,'').startsWith(compacta(m.nombre))).sort((a,b)=>b.nombre.length-a.nombre.length)[0];
      const datos={consulta,marca:indicada?.nombre||''};
      const {opciones,parcial}=await api('buscar-moto',datos);
      if(!vigente()||id!==turno)return;
      info.textContent=(parcial?'No se pudo consultar alguna fuente. ':'')+(opciones.length?'Elige la versión que vendes.':'No hay coincidencias. Prueba con menos palabras o completa la ficha abajo.');
      for(const item of opciones){
        const elegir=document.createElement('button');
        elegir.type='button';
        if(item.oficial){
          elegir.className='resultado-oficial';
          const sello=document.createElement('span');
          sello.textContent='Web oficial';
          elegir.append(sello);
        }
        elegir.append((item.aproximada?'Similar · ':'')+item.marca.toUpperCase()+' '+item.modelo+' · '+item.fuente);
        elegir.onclick=async(evento)=>{
          const actual=++turno;
          boton.disabled=false;
          info.textContent='Buscando especificaciones, colores y fotos…';
          resultados.querySelector('.enlace-fuente')?.remove();
          resultados.querySelector('.vista-web')?.remove();
          try{
            const ficha=await api('buscar-moto',{...datos,url:item.url});
            if(!vigente()||turno!==actual)return;
            const colores=ficha.colores||[];
            const aviso=colores.length?'Revisa las fotos y los colores antes de publicar.':'La ficha no indica colores disponibles. Completa el color y la foto.';
            const marca=marcas.find(m=>normal(m.nombre).replace(/[^a-z0-9]/g,'')===item.marca.replaceAll(' ',''));
            const vista=document.createElement('div');vista.className='vista-web';
            vista.innerHTML=`${item.oficial?'<span class="origen-oficial">Web oficial · '+esc(item.fuente)+'</span>':''}<strong>${esc(item.marca.toUpperCase()+' '+item.modelo)}</strong>
              <span>${ficha.specs.length?ficha.specs.length+' características':'Completa las especificaciones a mano'} · ${esc(ficha.tipo==='electrica'?'Eléctrica':ficha.tipo?'Gasolina':'Confirma el tipo')}</span>
              <strong>${ficha.precio?'Precio de referencia · '+esc(ficha.precio):'Sin precio de referencia'}</strong>
              <a target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">Ver ficha en ${esc(item.fuente)} ↗</a>
              <small>${aviso}</small>
              <button type="button" class="principal">Usar esta ficha</button>`;
            if(ficha.specs.length){
              const detalle=document.createElement('details');
              detalle.className='datos-ficha';
              detalle.innerHTML='<summary>Ver especificaciones técnicas</summary><dl>'+
                ficha.specs.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>';
              vista.querySelector('a').after(detalle);
            }
            if(ficha.pdf){
              const pdf=document.createElement('a');
              pdf.href=ficha.pdf;pdf.target='_blank';pdf.rel='noopener noreferrer';
              pdf.textContent='Ver ficha técnica en PDF ↗';
              vista.querySelector('a').after(pdf);
            }
            const galeria=document.createElement('div');
            galeria.className='colores-web';
            const seleccion=document.createElement('fieldset');
            seleccion.className='seleccion-principal';
            seleccion.innerHTML='<legend>Foto principal</legend><label><input type="radio" name="foto-base" value="auto" checked> Automática</label><small>O elige una foto para generar todos los colores con la misma vista.</small>';
            seleccion.append(galeria);
            for(const c of colores){
              const figura=document.createElement('figure');
              if(c.foto){
                const img=new Image();img.src=c.foto;img.alt=c.nombre||ficha.nombre;
                const elegirFoto=document.createElement('label');
                const radio=document.createElement('input');
                radio.type='radio';radio.name='foto-base';radio.value=String(colores.indexOf(c));
                radio.setAttribute('aria-label','Foto principal · '+(c.nombre||'Foto '+(colores.indexOf(c)+1)));
                elegirFoto.append(img,radio);
                figura.append(elegirFoto);
              }
              const titulo=document.createElement('figcaption');
              titulo.textContent=c.nombre||'Confirma el color';
              figura.append(titulo);
              if(c.estimada||!c.foto){
                const nota=document.createElement('small');
                nota.textContent=c.estimada?'Verifica el color':colores.some(x=>x.foto)?'Se intentará simular':'Falta foto';
                figura.append(nota);
              }
              galeria.append(figura);
            }
            if(colores.length)vista.querySelector('strong').after(galeria.querySelector('img')?seleccion:galeria);
            if(ficha.omitidos)vista.querySelector(':scope > small').textContent='Solo se importan 12 colores por producto. Revisa las variantes.';
            info.textContent=marca?'Revisa la versión. Tú decides el precio de venta.':'Esta marca todavía no está en la tienda. Agrégala en Marcas antes de importar.';
            const usar=vista.querySelector('button');
            usar.disabled=!marca;
            usar.onclick=async(evento)=>{
              const conservarOriginales=evento?.currentTarget?.classList.contains('sin-recorte');
              if(!vigente()||actual!==turno)return;
              const filas=el('variantes');
              if((el('modelo').value||el('detalles').children.length||filas.querySelector('img[src]')||filas.children.length>1||filas.querySelector('input:not([type])').value)&&
                !confirm('¿Reemplazar el modelo, las fotos y las características del formulario? Se conservará el precio que escribiste.'))return;
              const elegida=colores[seleccion.querySelector(':checked')?.value];
              seleccion.disabled=true;
              usar.disabled=true;
              vista.querySelector('.sin-recorte')?.remove();
              const fotos=[...galeria.querySelectorAll('img')];
              const claras=await Promise.all(fotos.map(async img=>{
                try{await img.decode();return fondoClaro(img)}catch{return false}
              }));
              if(!vigente()||actual!==turno)return;
              const orden=ordenarFotosFicha(colores,claras,elegida);
              let mensajeFondo='';
              if(orden[0]?.foto&&!orden[0].clara&&!conservarOriginales){
                info.textContent='Quitando el fondo con IA… La primera vez puede tardar unos segundos.';
                usar.textContent='Preparando foto…';
                try{
                  const principal=fotos.find(img=>img.getAttribute('src')===orden[0].foto);
                  orden[0].foto=await recortarFondo(principal);
                  for(const color of orden.slice(1))color.compartida=true;
                  mensajeFondo='Fondo blanco generado con IA. Revisa el recorte y los colores antes de guardar.';
                }catch{
                  if(!vigente()||actual!==turno)return;
                  info.textContent='No se pudo quitar el fondo. Puedes reintentar con la misma ficha.';
                  seleccion.disabled=false;usar.disabled=false;
                  usar.textContent='Reintentar con IA';
                  if(!vista.querySelector('.sin-recorte')){
                    const alternativa=document.createElement('button');
                    alternativa.type='button';
                    alternativa.className='sin-recorte';
                    alternativa.textContent='Usar ficha sin recorte';
                    alternativa.onclick=usar.onclick;
                    vista.append(alternativa);
                  }
                  return;
                }
                if(!vigente()||actual!==turno)return;
              }
              el('fabricante').value=marca.id;
              el('modelo').value=ficha.nombre;
              el('tipo').value=ficha.tipo;
              el('tipo').required=true;
              el('detalles').replaceChildren();
              ficha.specs.forEach(detalle);
              el('deshacer-resumen').hidden=true;el('resumen-moto').value='';
              el('detalles').closest('details').open=true;
              const origen=ficha.leidoPDF?'la ficha técnica de Davest':item.fuente;
              el('resultado-resumen').textContent=(ficha.pdf&&!ficha.leidoPDF?'No se pudo leer el PDF. ':'')+
                (ficha.specs.length?'Se completaron '+ficha.specs.length+' características de '+origen+'. Revisa los valores antes de guardar.':'La ficha no tiene especificaciones legibles. Puedes pegar un resumen arriba.');
              filas.replaceChildren();
              const usados=new Set();
              // Una variante sin foto usa el simulador de la primera foto disponible.
              for(const c of orden){
                const nombre=c.nombre||'';
                const tono=normal(nombre);
                let hex=c.hex?.toLowerCase()||tonos[tono]||tonos[tono.split(/[ /]/)[0]]||'#808080';
                if(usados.has(hex)){
                  const secundario=tono.split(/ con |\//)[1];
                  if(tonos[secundario]&&!usados.has(tonos[secundario]))hex=tonos[secundario];
                  else while(usados.has(hex))hex='#'+((parseInt(hex.slice(1),16)+1)%16777216).toString(16).padStart(6,'0');
                }
                usados.add(hex);
                const compartida=!!c.compartida;
                variante({img:c.foto,nombre,hex,compartida,manual:!!c.foto&&!compartida});
                if(c.estimada)filas.lastElementChild.querySelector('small').textContent='Foto de la galería · Verifica que coincida con el color.';
              }
              if(!colores.length)variante();
              resultados.replaceChildren(vista);usar.remove();seleccion.remove();
              info.textContent=mensajeFondo||'Ficha cargada. Revisa los colores y escribe tu precio antes de guardar.';
              (el('monto').disabled?el('oferta'):el('monto')).focus();
            };
            resultados.prepend(vista);resultados.scrollTop=0;info.scrollIntoView({block:'nearest'});
          }catch(e){
            if(!vigente()||turno!==actual)return;
            info.textContent=e.message;
            const enlace=document.createElement('a');
            enlace.className='enlace-fuente';enlace.href=item.url;enlace.target='_blank';enlace.rel='noopener noreferrer';
            enlace.textContent='Ver modelo en '+item.fuente+' ↗';elegir.after(enlace);
            if(!evento&&item.oficial){
              const alternativa=opciones.findIndex(o=>!o.oficial&&compacta(o.marca)===compacta(item.marca)&&
                compacta(o.modelo).replace(/20\d\d$/,'')===compacta(item.modelo).replace(/20\d\d$/,''));
              if(alternativa<0)return;
              const otro=resultados.querySelectorAll(':scope > button')[alternativa];
              await otro.onclick();
              const previa=resultados.querySelector('.vista-web');
              if(!vigente()||turno!==actual+1||!previa)return;
              const nota=document.createElement('small');
              nota.textContent='La ficha oficial no se pudo importar. Estos datos provienen de '+opciones[alternativa].fuente+'.';
              previa.prepend(nota,enlace);
            }
          }
        };
        resultados.append(elegir);
      }
      const primera=opciones[0];
      if(primera?.oficial&&!primera.aproximada&&compacta(consulta)!==compacta(primera.marca)){
        await resultados.firstElementChild.onclick();
      }
    }catch(e){if(vigente()&&turno===id)info.textContent=e.message}
    finally{if(vigente()&&turno===id)boton.disabled=false}
  };
}
const sugerenciasEtiqueta=['Nueva','Promoción','Últimas unidades','Más vendida','Nuevo ingreso','Oferta limitada','Exclusiva','Destacada'];
const paletaEtiqueta=[
  ['Rojo','#d7141a'],['Amarillo','#ffcd18'],['Naranja','#ff7714'],['Fucsia','#c90065'],
  ['Violeta','#7532d9'],['Azul','#1455ce'],['Verde','#05784b'],['Negro','#111111']
];
function editorEtiqueta(){
  return '<section class="editor-etiqueta" aria-label="Etiqueta del producto">'+
    '<div class="cabecera-etiqueta"><h3>Etiqueta del producto</h3><button type="button" id="quitar-etiqueta">Quitar</button></div>'+
    '<div class="sugerencias-etiqueta">'+sugerenciasEtiqueta.map(s=>'<button type="button" aria-pressed="false">'+s+'</button>').join('')+'</div>'+
    '<label>Texto de la etiqueta<input id="texto-etiqueta" maxlength="28" placeholder="Elige una sugerencia o escribe tu texto"></label>'+
    '<div class="paleta-etiqueta">'+paletaEtiqueta.map(([nombre,color])=>'<button type="button" data-fondo="'+color+'" style="--fondo:'+color+'" title="'+nombre+'" aria-label="'+nombre+'" aria-pressed="false"></button>').join('')+
    '<label>Otro color<input type="color" id="color-etiqueta"></label></div>'+
    '<div class="estilo-etiqueta"><label>Tipografía<select id="fuente-etiqueta">'+
    '<option value="archivo">Archivo</option><option value="deportiva">Deportiva</option>'+
    '<option value="clasica">Clásica</option><option value="mono">Monoespaciada</option></select></label>'+
    '<div><label>Color del texto<input type="color" id="tinta-etiqueta"></label>'+
    '<label class="linea"><input type="checkbox" id="contraste-auto"> Automático</label></div></div>'+
    '<small id="alerta-contraste" role="status" hidden>El texto tiene poco contraste. Prueba otro color o activa Automático.</small>'+
    '<div id="precios-promocion" hidden><div class="par">'+
    '<label>Precio anterior (S/)<input type="number" id="anterior" inputmode="numeric" min="2" max="9999999" required></label>'+
    '<label>Precio de oferta (S/)<input type="number" id="oferta" inputmode="numeric" min="1" max="9999998" required></label></div>'+
    '<output id="descuento-promocion" aria-live="polite"></output></div>'+
    '<small id="fin-promocion" hidden></small>'+
    '<div class="previa-etiqueta">Vista previa <output id="vista-etiqueta"></output></div></section>';
}
function leerEtiqueta(){
  const texto=el('texto-etiqueta').value.trim();
  if(!texto)return null;
  const etiqueta={texto,color:el('color-etiqueta').value,fuente:el('fuente-etiqueta').value};
  if(!el('contraste-auto').checked)etiqueta.colorTexto=el('tinta-etiqueta').value;
  return etiqueta;
}
function preciosEtiqueta(){
  return el('precios-promocion').hidden?{precioAnterior:null}:
    {precioAnterior:Number(el('anterior').value),precio:Number(el('oferta').value)};
}
function prepararEtiqueta(p){
  const etiqueta=p?.etiqueta;
  const monto=el('monto'),anterior=el('anterior'),oferta=el('oferta'),grupo=el('precios-promocion');
  anterior.value=p?.precioAnterior??p?.precio??'';
  oferta.value=p?.precioAnterior?p.precio:'';
  function calcular(){
    const a=Number(anterior.value),b=Number(oferta.value);
    const porcentaje=porcentajeOferta(a,b);
    const error=a&&b>=a?'La oferta debe ser menor que el precio anterior.':'';
    oferta.setCustomValidity(error);
    const salida=el('descuento-promocion');
    salida.textContent=error||(porcentaje?porcentaje+' de descuento · Ahorro de S/ '+(a-b).toLocaleString('en-US'):'Ingresa los dos precios para ver el descuento.');
    salida.classList.toggle('invalido',!!error);
  }
  anterior.oninput=oferta.oninput=calcular;
  const texto=el('texto-etiqueta'),color=el('color-etiqueta'),quitar=el('quitar-etiqueta');
  const fuente=el('fuente-etiqueta'),tinta=el('tinta-etiqueta'),auto=el('contraste-auto');
  fuente.value=etiqueta?.fuente||'archivo';
  auto.checked=!etiqueta?.colorTexto;
  tinta.value=etiqueta?.colorTexto||'#ffffff';
  texto.value=etiqueta?.texto||'';
  color.value=etiqueta?.color||paletaEtiqueta[0][1];
  const sugerencias=campos.querySelectorAll('.sugerencias-etiqueta button');
  const tonos=campos.querySelectorAll('[data-fondo]');
  function mostrar(){
    const actual=leerEtiqueta();
    const promocion=normal(actual?.texto||'')==='promocion';
    if(monto){
      if(promocion&&grupo.hidden)anterior.value=monto.value;
      if(!promocion&&!grupo.hidden)monto.value=anterior.value;
      monto.disabled=monto.closest('label').hidden=promocion;
    }
    grupo.hidden=anterior.disabled=oferta.disabled=!promocion;
    const fin=el('fin-promocion');
    fin.hidden=promocion||!p?.precioAnterior;
    if(!fin.hidden)fin.textContent=monto?'La promoción terminará y se usará el precio en soles del formulario.':'Al guardar se recuperará el precio de S/ '+p.precioAnterior.toLocaleString('en-US')+'.';
    calcular();
    if(auto.checked)tinta.value=colorAutomatico(color.value);
    const a=luminanciaEtiqueta(color.value),b=luminanciaEtiqueta(tinta.value);
    el('alerta-contraste').hidden=!actual||(Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5;
    el('vista-etiqueta').innerHTML=cintaProducto(actual)||'Sin etiqueta';
    quitar.hidden=!actual;
    for(const btn of sugerencias)btn.setAttribute('aria-pressed',btn.textContent===actual?.texto);
    for(const btn of tonos)btn.setAttribute('aria-pressed',btn.dataset.fondo===color.value);
  }
  for(const btn of sugerencias)btn.onclick=()=>{texto.value=btn.textContent;mostrar()};
  for(const btn of tonos)btn.onclick=()=>{color.value=btn.dataset.fondo;mostrar()};
  quitar.onclick=()=>{texto.value='';mostrar();texto.focus()};
  tinta.oninput=()=>{auto.checked=false;mostrar()};
  fuente.onchange=auto.onchange=texto.oninput=color.oninput=mostrar;
  mostrar();
}
function cambiarEtiqueta(m,p){
  abrir(m.nombre+' · '+p.nombre,editorEtiqueta(),async()=>{
    await api('guardar',{version,marca:m.id,id:p.id,accion:'etiqueta',etiqueta:leerEtiqueta(),...preciosEtiqueta()});
    avisar('Etiqueta actualizada.');
  });
  prepararEtiqueta(p);
}
function editar(m,p,rapido=false){
  if(rapido&&p.precioAnterior)return cambiarEtiqueta(m,p);
  const precio=`<label>Precio en soles (S/)<input id="monto" type="number" inputmode="numeric" min="1" max="9999999" required value="${p?.precioAnterior??p?.precio??''}"></label>`;
  abrir(rapido?'Cambiar precio':p?'Editar producto':'Agregar producto',rapido?
    `<p>${esc(m.nombre)} · ${esc(p.nombre)}</p><br>${precio}`:
    `${p?'':'<section class="resumen-ia buscador-moto"><label for="buscar-moto">Buscar moto en internet</label><div class="consulta"><input type="search" id="buscar-moto" maxlength="90" placeholder="Ej. Davest X7"><button type="button" id="buscar-web" class="principal">Buscar</button></div><small>Escribe la marca y el modelo. Primero verás las fichas oficiales disponibles y luego las de otros catálogos. El precio de referencia no se guarda.</small><p id="aviso-web" role="status"></p><div id="coincidencias"></div></section>'}
    <div class="par"><label>Marca<select required id="fabricante" ${p?'disabled':''}><option value="">Elegir marca</option>${opciones()}</select></label>
    <label>Modelo<input id="modelo" required maxlength="90" value="${esc(p?.nombre||'')}"></label></div>
    <div class="par"><label>Tipo<select id="tipo"><option value="combustion">Gasolina</option><option value="electrica">Eléctrica</option></select></label>${precio}</div>
    <label class="linea"><input type="checkbox" id="visible" ${p?.oculto?'':'checked'}> Mostrar en la tienda</label><br>
    ${editorEtiqueta()}
    <h3>Colores y fotos</h3><small>Al reemplazar la foto principal, se generarán los demás colores a partir de ella. La IA quita el fondo al subir una foto o editar un producto. Revisa el resultado antes de guardar.</small>
    <div id="variantes"></div><button type="button" id="compartir-foto">Usar la foto principal para todos los colores</button> <button type="button" id="otro">＋ Agregar color</button>
    <details open><summary>Especificaciones técnicas</summary>
    <div class="resumen-ia">
      <label for="resumen-moto">Resumen de la moto</label>
      <textarea id="resumen-moto" rows="4" maxlength="6000" placeholder="Ej. Motor de 1500 W, batería de 72 V y 28 Ah, autonomía de 65 km y frenos de disco."></textarea>
      <small>Pega la descripción del proveedor. Se actualizarán los campos que coincidan y se conservarán los demás.</small>
      <div><button type="button" class="principal" id="extraer-resumen">Completar con IA</button>
      <button type="button" id="deshacer-resumen" hidden>Deshacer</button></div>
      <p id="resultado-resumen" role="status"></p>
    </div><div id="detalles"></div><button type="button" id="mas">＋ Agregar característica</button></details>`,
    async()=>{
      const data={version,id:p?.id,precio:Number(el('monto').value)};
      if(rapido)Object.assign(data,{marca:m.id,accion:'precio'});
      else Object.assign(data,{
        etiqueta:leerEtiqueta(),...preciosEtiqueta(),marca:el('fabricante').value,nombre:el('modelo').value,tipo:el('tipo').value,oculto:!el('visible').checked,
        colores:[...campos.querySelectorAll('.variante')].map(div=>({
          original:div.automatica&&!div.compartida?div.fuente.getAttribute('src')||undefined:undefined,
          manual:div.querySelector('[type=checkbox]').checked,
          automatica:div.automatica,img:div.querySelector('img').getAttribute('src'),nombre:div.querySelector('input:not([type])').value,hex:div.querySelector('[type=color]').value})),
        specs:[...campos.querySelectorAll('.detalle')].map(div=>[...div.querySelectorAll('input')].map(i=>i.value))
      });
      if(!p)for(const id of ['marca','buscar','estado'])el(id).value='';
      await api('guardar',data);avisar('Cambios guardados en la tienda.');
    });
  if(rapido){el('monto').select();return}
  prepararEtiqueta(p);
  el('fabricante').value=m?.id||el('marca').value;
  el('tipo').value=p?.tipo||'combustion';
  (p?.colores||[{}]).forEach(variante);
  if(p){
    // Procesar una foto a la vez para limitar el uso de memoria en celulares.
    const lista=el('variantes');
    (async()=>{
      for(const fila of [...lista.children]){
        if(!lista.isConnected||!modal.open)break;
        await fila.revisarFondo();
      }
    })();
  }
  (p?.specs||[]).forEach(detalle);
  el('compartir-foto').onclick=()=>{
    if(el('variantes').children.length<2)return avisar('Agrega otro color para generar su foto.');
    compartirPrincipal();
  };
  el('otro').onclick=()=>{
    if(el('variantes').childElementCount>=12){el('error').textContent='Puedes añadir hasta 12 colores.';return}
    variante();
  };
  prepararResumen();
  if(!p)iniciarBusqueda();
}
el('nuevo').onclick=()=>editar();


el('nueva-marca').onclick=()=>{
  abrir('Agregar marca',`
    <label>Nombre de la marca<input id="nombre-marca" required maxlength="50" placeholder="Ej. Kawasaki"></label>
    <br><label>Subir logo original<input type="file" id="archivo-logo" accept="image/jpeg,image/png,image/webp"></label>
    <small>Elige un logo de la búsqueda o sube un archivo JPG, PNG o WebP.</small>
    <img id="vista-logo" hidden alt="Vista previa del logo">
    <label class="linea"><input type="checkbox" id="en-portada" checked> Mostrar en el carrusel de inicio</label>`,async()=>{
    const nombre=el('nombre-marca').value.trim().replace(/\s+/g,' ');
    const logo=el('vista-logo').getAttribute('src');
    if(!logo)throw Error('Selecciona un logo de la búsqueda o sube el archivo original.');
    await api('guardar',{version,accion:'marca',nombre,logo,carrusel:el('en-portada').checked});
    el('marca').value=marcas.find(m=>m.nombre===nombre).id;
    el('estado').value=el('buscar').value='';
    listar();
    cambiarVista('productos');
    avisar('Marca guardada. Ya puedes agregar su primer producto.');
  });
  const archivo=el('archivo-logo'),vista=el('vista-logo'),nombre=el('nombre-marca');
  const panel=document.createElement('section');
  panel.className='diseno alternativas';
  archivo.closest('label').before(panel);
  function limpiarLogo(){
    vista.hidden=true;vista.removeAttribute('src');
  }
  nombre.oninput=()=>{if(!archivo.files.length)limpiarLogo()};
  archivo.onchange=async()=>{
    const file=archivo.files[0];
    limpiarLogo();
    archivo.setCustomValidity('');
    if(!file)return;
    archivo.setCustomValidity('Espera a que se cargue el logo.');
    try{
      const src=await foto(file);
      if(file!==archivo.files[0])return;
      vista.src=src;vista.hidden=false;archivo.setCustomValidity('');
    }catch{
      if(file!==archivo.files[0])return;
      archivo.setCustomValidity('Elige otra imagen JPG, PNG o WebP de menos de 20 MB.');archivo.reportValidity();
    }
  };
  buscarMarcaEnRed(panel,nombre,api,src=>{
    archivo.value='';archivo.setCustomValidity('');
    vista.src=src;vista.hidden=false;
    panel.querySelector('p').textContent='Logo seleccionado. Revisa la vista previa antes de guardar.';
    vista.scrollIntoView?.({block:'nearest'});
  });
  nombre.focus();
};

function cambiarVista(id){
  for(const btn of document.querySelectorAll('[data-vista]')){
    const activa=btn.dataset.vista===id;
    btn.setAttribute('aria-pressed',activa);
    el(btn.dataset.vista).hidden=!activa;
  }
}
document.querySelectorAll('[data-vista]').forEach(btn=>btn.onclick=()=>cambiarVista(btn.dataset.vista));
el('crear-marca').onclick=()=>el('nueva-marca').click();
el('crear-banner').onclick=()=>editarBanner();
function editarBanner(b){
  abrir(b?'Editar banner':'Agregar banner',`
    <label>Descripción de la promoción (se completa al elegir un banner)<input id="descripcion" required maxlength="130" placeholder="Ej. Nuevos modelos eléctricos" value="${esc(b?.nombre||'')}"></label>
    <br><label>Subir imagen horizontal<input id="imagen-banner" type="file" accept="image/jpeg,image/png,image/webp" ${b?'':'required'}></label>
    <small>Recomendamos 1920 × 800 píxeles. La vista previa muestra el recorte de la portada.</small>
    <img id="previa-banner" alt="Vista previa del banner" ${b?'src="'+esc(b.img)+'"':'hidden'}>
    <label class="linea"><input type="checkbox" id="activo-banner" ${b?.oculto?'':'checked'}> Mostrar en la portada</label>`,async()=>{
      const archivo=el('imagen-banner');
      await api('guardar',{version,accion:'banner',id:b?.id,nombre:el('descripcion').value,
        oculto:!el('activo-banner').checked,img:archivo.files.length||el('previa-banner').dataset.generada?el('previa-banner').src:undefined});
      avisar('Banner guardado.');
    });
  const archivo=el('imagen-banner'),previa=el('previa-banner');
  archivo.onchange=async()=>{
    const file=archivo.files[0];
    if(!file){
      archivo.setCustomValidity('');
      previa.hidden=!b;
      if(b)previa.src=b.img;
      return;
    }
    archivo.setCustomValidity('Espera a que termine de cargar la imagen.');
    try{
      const src=await foto(file,1920);
      if(file!==archivo.files[0])return;
      previa.src=src;previa.hidden=false;archivo.setCustomValidity('');
    }catch{
      archivo.setCustomValidity('Elige otra imagen JPG, PNG o WebP de menos de 20 MB.');
      archivo.reportValidity();
    }
  };
  if(b)previa.dataset.original=b.img;
  ofrecerDiseno(el('descripcion'),archivo,previa,api,marcas);
  el('campos').querySelector('.modos-diseno button').focus({preventScroll:true});
}
function pintarPortada(){
  const ordenadas=marcas.slice().sort((a,b)=>(a.orden??0)-(b.orden??0));
  const n=ordenadas.filter(m=>!m.oculto&&m.carrusel!==false).length;
  el('recuento').textContent=n+' de '+marcas.length+' marcas en el carrusel';
  pintarLista(el('logos'),ordenadas,false);
  pintarLista(el('promos'),banners,true);
}
function pintarLista(destino,lista,promo){
  destino.replaceChildren();
  const accion=promo?'banner':'carrusel';
  lista.forEach((item,i)=>{
    const fila=document.createElement('div');
    const visible=promo?!item.oculto:item.carrusel!==false;
    const nombre=esc(item.nombre);
    const id=item.id;
    
    fila.className='elemento';
    fila.innerHTML=`<img src="${esc(promo?item.img:item.logo)}" alt="">
      <div><strong>${nombre}</strong><small>${promo?(visible?'Visible en portada':'Oculto'):''}</small></div>
      <div class="ordenar"><button aria-label="Subir ${nombre}" ${i===0?'disabled':''}>↑</button><button aria-label="Bajar ${nombre}" ${i===lista.length-1?'disabled':''}>↓</button></div>
      <button class="mostrar" aria-pressed="${visible}">${visible?'Ocultar':'Mostrar'}</button>
      ${promo?'<button class="editar">Editar</button><button class="borrar">Eliminar</button>':''}`;
    const guardar=async(operacion,paso)=>{
      try{
        await api('guardar',{version,accion,id,operacion,paso});
        avisar(promo?'Portada actualizada.':'Carrusel actualizado.');
      }catch(e){avisar(e.message)}
    };
    fila.querySelectorAll('.ordenar button').forEach((btn,j)=>btn.onclick=()=>guardar('mover',j?1:-1));
    if(promo)fila.querySelector('.mostrar').onclick=()=>guardar('visibilidad');
    if(promo){
      fila.querySelector('.editar').onclick=()=>editarBanner(item);
      fila.querySelector('.borrar').onclick=()=>{
        abrir('¿Eliminar este banner?',`<p>${nombre}</p><img id="previa-banner" src="${esc(item.img)}" alt="">`,async()=>{
          await api('guardar',{version,accion,id,operacion:'eliminar'});
          avisar('Banner eliminado.');
        });
        el('guardar').textContent='Eliminar banner';
      };
    }
    if(!promo){
      const estado=fila.querySelector('small');
      estado.textContent=(item.oculto?'Marca oculta':'Visible')+' · '+item.productos.length+(item.productos.length===1?' modelo':' modelos');
      const boton=fila.querySelector('.mostrar');
      const control=document.createElement('label');
      control.className='linea control-carrusel';
      control.innerHTML='<input type="checkbox" '+(visible?'checked ':'')+(item.oculto?'disabled':'')+'> En carrusel';
      const check=control.firstElementChild;
      check.onchange=async()=>{
        check.disabled=true;
        try{await api('guardar',{version,accion:'carrusel',id});avisar('Carrusel actualizado.')}
        catch(e){check.checked=visible;check.disabled=false;avisar(e.message)}
      };
      boton.replaceWith(control);
      fila.append(accionesTienda(item));
    }
    destino.append(fila);
  });
}
api('catalogo').catch(e=>{acceso(false);if(e.message!=='Inicia sesión.')avisar(e.message)});
