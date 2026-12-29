// El texto se compone aparte para respetar la ortografía que escribió la tienda.
async function componerDiseno(src,nombre){
  const img=new Image();
  img.src=src;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=1920;
  canvas.height=800;
  const ctx=canvas.getContext('2d');
  ctx.textBaseline='middle';
  const escala=Math.max(1920/img.naturalWidth,800/img.naturalHeight);
  const w=img.naturalWidth*escala,h=img.naturalHeight*escala;
  ctx.drawImage(img,(1920-w)/2,(800-h)/2,w,h);
  const sombra=ctx.createLinearGradient(0,0,1320,0);
  sombra.addColorStop(0,'rgba(0,0,0,.94)');
  sombra.addColorStop(.62,'rgba(0,0,0,.88)');
  sombra.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=sombra;
  ctx.fillRect(0,0,1320,800);
  let lineas,tam=126;
  do{
    ctx.font='800 '+tam+'px Archivo, sans-serif';
    lineas=[''];
    for(const palabra of nombre.split(/\s+/)){
      const linea=(lineas.at(-1)+' '+palabra).trim();
      if(lineas.at(-1)&&ctx.measureText(linea).width>800)lineas.push(palabra);
      else lineas[lineas.length-1]=linea;
    }
    if(lineas.length*tam*1.1<490)break;
    tam-=4;
  }while(tam>32);
  const y=420-(lineas.length-1)*tam*.55;
  ctx.fillStyle='#ff261c';
  ctx.fillRect(155,y-tam*.83,120,12);
  ctx.fillStyle='white';
  lineas.forEach((l,i)=>ctx.fillText(l,155,y+i*tam*1.1,800));
  return canvas.toDataURL('image/jpeg',.93);
}

function ofrecerDiseno(nombre,archivo,vista,solicitar,marcas=[]){
  const zona=document.createElement('section');
  zona.className='diseno';
  zona.innerHTML=`<h3>Crear banner con IA</h3>
    <small>Usaremos la descripción como título. La moto es ilustrativa. Revisa que coincida con tu promoción.</small>
    <label>Estilo o detalles (opcional)<input maxlength="240" placeholder="Ej. Scooter roja en una avenida al atardecer"></label>
    <button type="button" class="generar">Generar banner</button>
    <small>Cada propuesta consume crédito de IA. Solo se publica al guardar.</small>
    <p role="status"></p>
    <div hidden><img alt="Propuesta de la IA"><button type="button" class="principal">Usar esta imagen</button></div>`;
  archivo.closest('label').before(zona);
  const estilo=zona.querySelector('input'),crear=zona.querySelector('.generar'),estado=zona.querySelector('p');
  const propuesta=zona.querySelector('div'),imagen=zona.querySelector('img');
  let turno=0;
  function invalidar(){
    turno++;propuesta.hidden=true;estado.textContent='';crear.disabled=false;
    if(vista.dataset.generada){
      delete vista.dataset.generada;
      archivo.required=!vista.dataset.original;
      archivo.onchange();
    }
  }
  nombre.addEventListener('input',invalidar);
  archivo.addEventListener('change',()=>{delete vista.dataset.generada;turno++;propuesta.hidden=true;estado.textContent='';crear.disabled=false});
  crear.onclick=async()=>{
    const texto=nombre.value.trim();
    if(!texto){nombre.focus();estado.textContent='Escribe primero la descripción de la promoción.';return}
    const id=++turno;
    crear.disabled=true;propuesta.hidden=true;estado.textContent='Creando tu propuesta…';
    try{
      const resultado=await solicitar('diseno',{tipo:'banner',nombre:texto,idea:estilo.value.trim()});
      const src=await componerDiseno(resultado.imagen,texto);
      if(id!==turno||!zona.isConnected)return;
      imagen.src=src;propuesta.hidden=false;crear.textContent='Generar otra versión';
      estado.textContent='Revisa la propuesta y pulsa «Usar esta imagen» para seleccionarla.';
    }catch(e){if(id===turno)estado.textContent=e.message}
    finally{if(id===turno)crear.disabled=false}
  };
  const alterna=document.createElement('section');
  alterna.className='diseno alternativas';
  const modos=document.createElement('div');
  modos.className='modos-diseno';
  modos.innerHTML=`<button type="button" aria-pressed="true">Banners listos</button><button type="button" aria-pressed="false">Crear con IA</button>`;
  zona.before(modos,alterna);
  zona.hidden=true;
  const botones=modos.querySelectorAll('button');
  botones.forEach((boton,i)=>boton.onclick=()=>{
    alterna.hidden=i===1;zona.hidden=i===0;
    botones.forEach(b=>b.setAttribute('aria-pressed',String(b===boton)));
  });
  const aviso=document.createElement('p');
  aviso.setAttribute('role','status');aviso.className='seleccion-diseno';
  vista.before(aviso);
  nombre.addEventListener('input',()=>{aviso.textContent=''});
  archivo.addEventListener('change',()=>{aviso.textContent='';archivo.required=!vista.dataset.original});
  function elegir(src,titulo){
    turno++;crear.disabled=false;
    if(titulo)nombre.value=titulo;
    archivo.value='';archivo.required=false;archivo.setCustomValidity('');
    vista.src=src;vista.hidden=false;vista.dataset.generada='1';
    propuesta.hidden=true;estado.textContent='';
    aviso.textContent='Imagen seleccionada. Pulsa «Guardar cambios» para confirmar.';
    vista.scrollIntoView?.({block:'nearest'});
  }
  propuesta.querySelector('button').onclick=()=>elegir(imagen.src);
  ofrecerBanners(alterna,marcas,elegir);
}

function buscarMarcaEnRed(panel,nombre,solicitar,elegir){
  panel.innerHTML=`<button type="button" class="buscar-logo">Buscar logo original</button>
    <small>Con el nombre buscamos la web oficial y sus logos automáticamente. Revisa la fuente antes de elegir.</small>
    <details><summary>¿No aparece? Buscar en otra web</summary>
      <label>Web de la marca (opcional)<input type="text" inputmode="url" maxlength="500" placeholder="https://www.marca.com" autocomplete="off"></label>
      <small>Pega la dirección y pulsa «Buscar logo original». También buscaremos en esa página.</small>
    </details>
    <a class="web-encontrada" target="_blank" rel="noopener noreferrer" hidden></a><p role="status"></p><div class="opciones-logo"></div>`;
  const buscar=panel.querySelector('button'),estado=panel.querySelector('p'),lista=panel.querySelector('div');
  let turno=0;
  const web=panel.querySelector('input'),enlace=panel.querySelector('.web-encontrada');
  for(const campo of [nombre,web])campo.addEventListener('input',()=>{turno++;enlace.hidden=true;buscar.disabled=false;lista.replaceChildren();estado.textContent=''});
  buscar.onclick=async()=>{
    if(!nombre.value.trim()){nombre.focus();estado.textContent='Escribe el nombre de la marca arriba.';return}
    const id=++turno;
    enlace.hidden=true;lista.replaceChildren();buscar.disabled=true;estado.textContent='Buscando la web oficial y sus logos…';
    try{
      const {logos,sitio}=await solicitar('logos',{nombre:nombre.value.trim(),web:web.value.trim()});
      if(id!==turno||!panel.isConnected)return;
      if(sitio){
        enlace.href=sitio;enlace.hidden=false;
        enlace.textContent='Web según Wikidata · '+new URL(sitio).hostname+' ↗';
      }
      estado.textContent=logos.length?'Elige el logo que corresponde a la marca.':'Sin resultados. Prueba con el nombre corto de la marca o sube el archivo oficial.';
      if(web.value.trim()&&logos.length&&!logos.some(l=>l.titulo.startsWith('Web indicada')||l.titulo.startsWith('Web oficial')))estado.textContent='No encontramos un logo en esa página. Estas son otras opciones.';
      for(const logo of logos){
        const item=document.createElement('div');
        item.innerHTML='<button type="button" disabled><img alt=""><span></span></button><a target="_blank" rel="noopener noreferrer">Ver fuente ↗</a>';
        const usar=item.querySelector('button'),img=item.querySelector('img');
        item.querySelector('span').textContent=logo.titulo;
        item.querySelector('a').href=logo.fuente;
        img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
        img.onload=()=>{usar.disabled=false};
        img.onerror=()=>{item.remove();if(!lista.children.length&&id===turno)estado.textContent='No se pudieron cargar los logos. Inténtalo de nuevo o sube el archivo.'};
        img.src=logo.imagen;
        usar.onclick=()=>{
          const canvas=document.createElement('canvas');
          canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(img,0,0);
          elegir(canvas.toDataURL('image/jpeg',.96));
        };
        lista.append(item);
      }
    }catch(e){if(id===turno)estado.textContent=e.message}
    finally{if(id===turno)buscar.disabled=false}
  };
}

async function bannerCatalogo(moto,i){
  const foto=new Image();
  foto.src=moto.img;await foto.decode();
  const canvas=document.createElement('canvas');
  canvas.width=1920;canvas.height=800;
  const ctx=canvas.getContext('2d');
  const fondo=['#b30916','#151516','#f2f2f2'][i];
  const tinta=i===2?'#121212':'#fff';
  const acento=i===0?'#fff':'#ed1823';
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1920,800);
  ctx.fillStyle=fondo;
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1070,0);ctx.lineTo(870,800);ctx.lineTo(0,800);ctx.fill();
  ctx.fillStyle=acento;
  ctx.beginPath();ctx.moveTo(1080,0);ctx.lineTo(1100,0);ctx.lineTo(900,800);ctx.lineTo(880,800);ctx.fill();
  const escala=Math.min(720/foto.naturalWidth,700/foto.naturalHeight);
  const w=foto.naturalWidth*escala,h=foto.naturalHeight*escala;
  ctx.drawImage(foto,1430-w/2,400-h/2,w,h);
  ctx.fillRect(145,155,88,9);
  ctx.fillStyle=tinta;
  ctx.font='700 37px Archivo,sans-serif';
  ctx.fillText('RAYMUNDO MOTOS',145,228);
  ctx.font='900 112px Archivo,sans-serif';
  const lineas=[['Elige tu','próxima moto'],['Descubre','este modelo'],['Explora','el catálogo']][i];
  ctx.fillText(lineas[0],140,380,740);ctx.fillText(lineas[1],140,494,740);
  ctx.font='700 52px Archivo,sans-serif';
  ctx.fillText(moto.nombre,145,620,680);
  return canvas.toDataURL('image/jpeg',.92);
}

function ofrecerBanners(panel,marcas,elegir){
  panel.innerHTML=`<small>Elige una portada lista con fotos de tu catálogo. No necesitas escribir ni usar créditos.</small>
    <div class="opciones-banner"></div><p role="status"></p><button type="button">Ver otras opciones</button>`;
  const lista=panel.querySelector('div'),mas=panel.querySelector('button'),estado=panel.querySelector('p');
  const grupos=marcas.filter(m=>!m.oculto).map(m=>m.productos.filter(p=>!p.oculto&&p.colores?.[0]?.img).map(p=>({
    nombre:p.nombre.toLowerCase().startsWith(m.nombre.toLowerCase())?p.nombre:m.nombre+' '+p.nombre,img:p.colores[0].img
  })));
  const motos=[];
  while(grupos.some(g=>g.length))for(const g of grupos)if(g.length)motos.push(g.shift());
  let inicio=0;
  mas.hidden=motos.length<=3;
  mas.onclick=async()=>{
    mas.disabled=true;lista.replaceChildren();estado.textContent='Preparando opciones…';
    for(let i=0;i<3&&motos.length;i++){
      const moto=motos[(inicio+i)%motos.length];
      try{
        const src=await bannerCatalogo(moto,i);
        if(!panel.isConnected)return;
        const boton=document.createElement('button');
        boton.type='button';boton.innerHTML='<img alt=""><span></span>';
        boton.querySelector('img').src=src;
        boton.querySelector('span').textContent='Elegir '+moto.nombre;
        boton.onclick=()=>elegir(src,('Raymundo Motos · '+moto.nombre).slice(0,130));
        lista.append(boton);
      }catch{/* Una foto no disponible no debe bloquear las demás. */}
    }
    inicio+=3;mas.disabled=false;
    estado.textContent=lista.children.length?'':'No hay fotos disponibles. Sube una imagen o prueba el generador con IA.';
  };
  mas.onclick();
}
