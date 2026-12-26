const fuentes=['https://somosmoto.pe','https://ovejanegramotors.pe'];
const indices=new Map();
const fallo=mensaje=>{throw Object.assign(new Error(mensaje),{status:400})};
const clave=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const limpiar=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
async function leer(url,foto=false){
  const r=await fetch(url,{signal:AbortSignal.timeout(8500),redirect:'error'});
  if(!r.ok)throw Error('Fuente no disponible');
  const partes=[];
  let n=0;
  for await(const chunk of r.body){
    n+=chunk.length;
    if(n>(foto?2850000:1600000))throw Error('Archivo grande');
    partes.push(chunk);
  }
  const bytes=Buffer.concat(partes);
  if(!foto)return bytes.toString('utf8');
  const tipo=r.headers.get('content-type')?.split(';')[0];
  if(!['image/png','image/webp','image/jpeg'].includes(tipo))return null;
  return 'data:'+tipo+';base64,'+bytes.toString('base64');
}
async function indice(i){
  if(indices.get(i)?.hasta>Date.now())return indices.get(i).items;
  const xml=await leer(fuentes[i]+(i?'/sitemap.xml':'/sitemap/motos.xml'));
  const items=[];
  for(const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
    if(!url.startsWith(fuentes[i]+'/'))continue;
    const ruta=url.slice(fuentes[i].length+1);
    if(!/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9]*$/i.test(ruta))continue;
    const [marca,,modelo,id]=ruta.split('/');
    if(i?(!['greenline','tailg'].includes(marca)||id):!id)continue;
    items.push({i,url,marca:marca.replace(/-pulsar$/,'').replace(/-/g,' '),modelo:modelo.replace(/-/g,' ').toUpperCase(),fuente:i?'Oveja Negra Motors':'Somos Moto'});
  }
  if(!items.length)throw Error('Índice vacío');
  indices.set(i,{hasta:Date.now()+3600000,items});
  return items;
}
// Índice TF-IDF de trigramas para ordenar variantes y tolerar errores de escritura.
function buscar(items,consulta,marca){
  const q=clave(consulta),f=clave(marca);
  const fragmentos=s=>new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3)));
  const frecuencia=new Map();
  const documentos=items.map(item=>{
    const m=clave(item.marca),modelo=clave(item.modelo),sinAnio=modelo.replace(/20\d\d$/,'');
    const rasgos=fragmentos(m+sinAnio);
    for(const r of rasgos)frecuencia.set(r,(frecuencia.get(r)||0)+1);
    return {item,m,modelo,sinAnio,rasgos};
  });
  const peso=r=>(1+Math.log((items.length+1)/(1+(frecuencia.get(r)||0))))**2;
  const suma=xs=>[...xs].reduce((v,x)=>v+peso(x),0);
  const marcaEscrita=documentos.find(d=>q.startsWith(d.m))?.m;
  const consultaRasgos=fragmentos(q),norma=suma(consultaRasgos);
  return documentos.flatMap(({item,m,modelo,sinAnio,rasgos})=>{
    if((f&&m!==f)||(marcaEscrita&&m!==marcaEscrita))return [];
    const texto=q.startsWith(m)?q.slice(m.length):q;
    if(!texto)return [];
    const similitud=norma&&rasgos.size?suma([...consultaRasgos].filter(x=>rasgos.has(x)))/Math.sqrt(norma*suma(rasgos)):0;
    const exacto=modelo.includes(texto);
    if(!exacto&&(texto.length<4||similitud<.53||(texto.match(/\d+/g)||[]).some(n=>!modelo.includes(n))))return [];
    const puntos=(sinAnio===texto?4:0)+(exacto?2:0)+(modelo.startsWith(texto)?1:0)+similitud;
    return [{...item,puntos,aproximada:!exacto}];
  }).sort((a,b)=>b.puntos-a.puntos||b.modelo.localeCompare(a.modelo)).slice(0,12);
}
function extraer(html,item){
  const datos=new Map();
  function incluir(k,v){
    k=limpiar(k).replace(/Máxima/g,'máxima').replace(/\s*\*$/,'').replace(/^velocidad máx\.$/i,'Velocidad máxima');
    v=limpiar(v);
    if(!k||!v||k.length>65||v.length>260||/^(?:-|n\/d|no disponible)$/i.test(v))return;
    datos.set(k[0].toUpperCase()+k.slice(1),v);
  }
  let nombre,precio,color,hex,imagen;
  if(item.i){
    nombre=html.match(/<span class="mx-name"[^>]*>([^<]+)/)?.[1];
    precio=html.match(/class="mx-price">\s*(S\/\s*[\d,.]+)/)?.[1];
    const foto=html.match(/<img src="(https:\/\/media\.ovejanegra\.group\/productos\/[a-z0-9/-]+\.webp)" alt="[^"]*?— ([^"]+)"/i);
    imagen=foto?.[1];color=foto?.[2]?.split(' - ')[0];
    for(const [,k,v] of html.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]+)<\/dd>/g)){
      if(k==='Requisito')break;
      incluir(k,v);
    }
  }else{
    for(const [,json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([^<]*)<\/script>/gi)){
      try{
        const p=JSON.parse(json);
        if(p['@type']!=='Product')continue;
        nombre=p.name;
        for(const a of p.additionalProperty||[])incluir(a.name,String(a.value||a.maxValue||'')+' '+(a.unitText||''));
      }catch{}
    }
    precio=html.match(/id="fichaPriceSecondary">\s*(S\/\s*[\d,.]+)/)?.[1];
    const foto=html.match(/class="ficha-main-image"\s+src="(\/images\/models\/colors\/[a-z0-9_-]+\.(?:png|webp|jpg))"/i);
    if(foto)imagen=fuentes[0]+foto[1];
    const boton=html.match(/<button[^>]*myColorBox has-photo[^>]+>/i)?.[0]||'';
    color=boton.match(/title="([^"]+)"/)?.[1];
    hex=boton.match(/#[0-9a-f]{6}/i)?.[0];
    const re=/<h3[^>]*class="fichaTabSubTitle"[^>]*>([^<]+)<\/h3>\s*<h4 class="fichaTabText(?:Special)?">([\s\S]*?)<\/h4>(?:\s*<h4 class="fichaTabText">([\s\S]*?)<\/h4>)?/gi;
    for(const [,k,v,otro] of html.matchAll(re)){
      if(!/^(tipo de|ratio de|sistema de|suspensi|cilindrada|nro\.|potencia|torque|freno|neum.tico|aro |octanaje|capacidad de|autonom.a|rendimiento|transmisi|velocidad|peso|carga |asientos|bater.a|tiempo de carga)/i.test(k.trim()))continue;
      incluir(k,v+(otro?' · '+otro:''));
    }
  }
  if(!datos.size)fallo('No encontré especificaciones verificables para esta versión.');
  const tipo=item.i||datos.has('Batería')&&!datos.has('Cilindrada')?'electrica':datos.has('Cilindrada')?'combustion':'';
  return {nombre:limpiar(nombre||item.modelo).slice(0,90),tipo,precio:precio?.trim(),color:limpiar(color||'').slice(0,60),hex,imagen,specs:[...datos]};
}
export async function consultarMoto(data){
  const {consulta,marca='',url}=data;
  if(typeof consulta!=='string'||clave(consulta).length<2||consulta.length>90||typeof marca!=='string'||marca.length>50)fallo('Escribe el modelo que buscas.');
  const resultados=await Promise.allSettled(fuentes.map((_,i)=>indice(i)));
  const items=resultados.flatMap(r=>r.value||[]);
  if(!items.length)fallo('No se pudo conectar con los catálogos. Prueba más tarde o pega el resumen.');
  const opciones=buscar(items,consulta,marca);
  if(!url)return {opciones,parcial:resultados.some(r=>r.status==='rejected')};
  // Solo se consultan fichas del índice y rutas de fotos de los proveedores.
  const item=opciones.find(x=>x.url===url);
  if(!item)fallo('Busca el modelo nuevamente.');
  const html=await leer(item.url).catch(()=>fallo('No se pudo abrir esa ficha.'));
  const {imagen,...ficha}=extraer(html,item);
  let foto=imagen?await leer(imagen,true).catch(()=>null):null;
  if(!foto&&imagen&&!item.i)foto=await leer(imagen.replace('/models/colors/','/models/thumbnails/colors/'),true).catch(()=>null);
  return {...ficha,foto};
}
