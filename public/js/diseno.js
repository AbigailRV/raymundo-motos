// El texto se compone aparte para respetar la ortografía que escribió la tienda.
async function componerDiseno(src,marca,nombre){
  const img=new Image();
  img.src=src;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=marca?900:1920;
  canvas.height=marca?760:800;
  const ctx=canvas.getContext('2d');
  ctx.textBaseline='middle';
  if(marca){
    ctx.fillStyle='white';
    ctx.fillRect(0,0,900,760);
    ctx.drawImage(img,150,0,600,600);
    ctx.textAlign='center';
    ctx.fillStyle='#131313';
    ctx.font='900 130px Archivo, sans-serif';
    ctx.fillText(nombre,450,650,850);
  }else{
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
  }
  return canvas.toDataURL('image/jpeg',.93);
}

function ofrecerDiseno(tipo,nombre,archivo,vista,solicitar){
  const marca=tipo==='marca';
  const zona=document.createElement('section');
  zona.className='diseno';
  zona.innerHTML=`<h3>Crear ${marca?'logo':'banner'} con IA</h3>
    <small>${marca?'Crea un símbolo original con el nombre de la marca. Si tienes el logo oficial, súbelo abajo.':'Usaremos la descripción como título. La moto es ilustrativa. Revisa que coincida con tu promoción.'}</small>
    <label>Estilo o detalles (opcional)<input maxlength="240" placeholder="${marca?'Ej. Un ala roja sobre blanco':'Ej. Scooter roja en una avenida al atardecer'}"></label>
    <button type="button" class="generar">Generar ${marca?'logo':'banner'}</button>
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
      archivo.required=!marca&&!vista.dataset.original;
      archivo.onchange();
    }
  }
  nombre.addEventListener('input',invalidar);
  archivo.addEventListener('change',()=>{delete vista.dataset.generada;turno++;propuesta.hidden=true;estado.textContent='';crear.disabled=false});
  crear.onclick=async()=>{
    const texto=nombre.value.trim();
    if(!texto){nombre.focus();estado.textContent=marca?'Escribe primero el nombre de la marca.':'Escribe primero la descripción de la promoción.';return}
    const id=++turno;
    crear.disabled=true;propuesta.hidden=true;estado.textContent='Creando tu propuesta…';
    try{
      const resultado=await solicitar('diseno',{tipo,nombre:texto,idea:estilo.value.trim()});
      const src=await componerDiseno(resultado.imagen,marca,texto);
      if(id!==turno||!zona.isConnected)return;
      imagen.src=src;propuesta.hidden=false;crear.textContent='Generar otra versión';
      estado.textContent='Revisa la propuesta y pulsa «Usar esta imagen» para seleccionarla.';
    }catch(e){if(id===turno)estado.textContent=e.message}
    finally{if(id===turno)crear.disabled=false}
  };
  propuesta.querySelector('button').onclick=()=>{
    archivo.value='';archivo.required=false;archivo.setCustomValidity('');
    vista.src=imagen.src;vista.hidden=false;vista.dataset.generada='1';
    propuesta.hidden=true;estado.textContent='Imagen seleccionada. Pulsa «Guardar cambios» para confirmar.';
  };
}
