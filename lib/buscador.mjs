import {identificar,indiceOficial,fichaOficial} from './fabricantes.mjs';
import {leerTabla} from './ficha-davest.mjs';
const fuentes=['https://somosmoto.pe','https://ovejanegramotors.pe','https://motosdavest.com'];
const DAVEST=2;
const indices=new Map();
const fallo=mensaje=>{throw Object.assign(new Error(mensaje),{status:400})};
const clave=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const limpiar=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
async function leer(url,formato='html'){
  const limite={html:1600000,foto:2850000,pdf:6000000}[formato];
  const r=await fetch(url,{signal:AbortSignal.timeout(8500),redirect:'error'});
  if(!r.ok)throw Error('Fuente no disponible');
  const partes=[];
  let n=0;
  for await(const chunk of r.body){
    n+=chunk.length;
    if(n>limite)throw Error('Archivo grande');
    partes.push(chunk);
  }
  const bytes=Buffer.concat(partes);
  if(formato==='pdf')return bytes;
  if(formato==='html')return bytes.toString('utf8');
  const tipo=r.headers.get('content-type')?.split(';')[0];
  if(!['image/png','image/webp','image/jpeg'].includes(tipo))throw Error('Formato no admitido');
  return bytes;
}
async function indice(i){
  if(indices.get(i)?.hasta>Date.now())return indices.get(i).items;
  const xml=await leer(fuentes[i]+['/sitemap/motos.xml','/sitemap.xml','/wp-sitemap-posts-product-1.xml'][i]);
  const items=[];
  for(const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
    if(!url.startsWith(fuentes[i]+'/'))continue;
    const ruta=url.slice(fuentes[i].length+1);
    if(i===DAVEST){
      const slug=ruta.match(/^product\/([a-z0-9-]+)\/$/)?.[1];
      if(!slug||/^(casco|cuidados|accesorios?)(-|$)/.test(slug))continue;
      const modelo=slug.replace(/^\d+-/,'').replace(/^muy-pronto-|-(?:muy-pronto|pronto|nuevo(?:-ingreso)?)$/,'').replace(/-/g,' ').toUpperCase();
      items.push({i,url,marca:'davest',modelo,fuente:'Motos Davest',oficial:true});
      continue;
    }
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
  const q=clave(consulta).replace(/^motos/,''),f=clave(marca);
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
  const marcaEscrita=f||documentos.filter(d=>q.startsWith(d.m)).sort((a,b)=>b.m.length-a.m.length)[0]?.m;
  const consultaRasgos=fragmentos(q),norma=suma(consultaRasgos);
  return documentos.flatMap(({item,m,modelo,sinAnio,rasgos})=>{
    if((f&&m!==f)||(marcaEscrita&&m!==marcaEscrita))return [];
    const texto=q.startsWith(m)?q.slice(m.length):q;
    if(!texto)return item.oficial||m==='davest'?[{...item,puntos:1,aproximada:false}]:[];
    const similitud=norma&&rasgos.size?suma([...consultaRasgos].filter(x=>rasgos.has(x)))/Math.sqrt(norma*suma(rasgos)):0;
    const exacto=modelo.includes(texto)||(m==='bajaj'&&modelo.replace('dominard','dominar').includes(texto));
    const variante=item.i===DAVEST&&modelo.length>=4&&texto.startsWith(modelo)&&/^\d+v$/.test(texto.slice(modelo.length));
    if(!exacto&&!variante&&(texto.length<4||similitud<.53||(texto.match(/\d+/g)||[]).some(n=>!modelo.includes(n))))return [];
    const puntos=(item.i===DAVEST&&exacto ? 0.1 : 0)+(sinAnio===texto?4:0)+(exacto?2:0)+(modelo.startsWith(texto)?1:0)+similitud;
    return [{...item,puntos,aproximada:!exacto}];
  }).sort((a,b)=>b.puntos-a.puntos||b.modelo.localeCompare(a.modelo)).slice(0,12);
}
function fichaDavest(html,item,incluir){
  const titulo=html.match(/<h1 class="product_title entry-title">([\s\S]*?)<\/h1>/i)?.[1];
  if(!titulo)fallo('No se encontró la ficha de Davest.');
  const nombre=limpiar(titulo).replace(/^\d+[.:]\s*/,'').replace(/\s*\(agotado\)$/i,'').slice(0,90);
  const categorias=html.match(/class="product type-product [^"]+"/)?.[0]||'';
  const tipo=categorias.includes('product_cat-electricas-davest')?'electrica':categorias.includes('product_cat-combustion')?'combustion':'';
  const galeria=html.split('class="woocommerce-product-gallery__image"')[1]||'';
  const imagen=galeria.match(/<img\b[^>]*\ssrc="(https:\/\/motosdavest\.com\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w.-]+\.(?:png|webp|jpe?g))"/i)?.[1];
  const descripcion=html.split('class="progression-studios-short-description">')[1]?.split('<p class="price"')[0]||'';
  const texto=limpiar(descripcion.replace(/&#8211;|&ndash;/g,'–').replace(/<br\b[^>]*>|<\/p>/gi,'✅')).replace(/\s*\/\s*h\b/gi,'/h');
  const precio=texto.match(/precio regular\s*:?\s*(S\/\s*[\d,.]+)/i)?.[1];
  // Solo datos técnicos explícitos, sin promociones ni datos de contacto del proveedor.
  const campos=[
    ['Motor',/motor\s*(?:de |:\s*)?(\d+(?:[.,]\d+)?\s*(?:kw|w|cc))\b/i],
    ['Batería',/batería\s*(?:de |:\s*)?(\d+\s*V\s*\d+(?:[.,]\d+)?\s*Ah)/i],
    ['Velocidad máxima',/velocidad máxima\s*(?:de |:\s*)?(\d+\s*km\/h)/i],
    ['Autonomía',/autonomía\s*(?:de |:\s*)?(\d+\s*km)\b/i],
    ['Capacidad de carga',/capacidad de carga\s*(?:de |:\s*)?(\d+\s*kg)/i],
    ['Tiempo de carga',/tiempo de carga\s*(?:de |:\s*)?(\d+(?:\s*[-–a]\s*\d+)?\s*horas)/i],
    ['Frenos',/frenos de (disco y tambor|disco|tambor)\b/i],
    ['Neumáticos',/neumáticos\s*([\d. –/-]+\d)/i]
  ];
  for(const [k,re] of campos){
    const valor=texto.match(re)?.[1];
    if(valor)incluir(k,valor);
  }
  return {nombre:nombre||item.modelo,tipo,precio,imagen};
}
function extraer(html,item){
  const datos=new Map();
  function incluir(k,v){
    k=limpiar(k).replace(/Máxima/g,'máxima').replace(/\s*\*$/,'').replace(/^velocidad máx\.$/i,'Velocidad máxima');
    v=limpiar(v);
    if(!k||!v||k.length>65||v.length>260||/^(?:-|n\/d|no disponible)$/i.test(v))return;
    datos.set(k[0].toUpperCase()+k.slice(1),v);
  }
  if(item.i===DAVEST)return {...fichaDavest(html,item,incluir),specs:[...datos]};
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
async function completarDavest(html,ficha){
  // Aceptar únicamente el botón de ficha técnica del producto, nunca URLs del cliente.
  const id=html.match(/<a\s+href="https:\/\/drive\.google\.com\/file\/d\/([\w-]{20,80})\/view[^"]*"[^>]*>\s*<img[^>]*\/VerFicha[^"]*\.png"/i)?.[1];
  if(!id)return;
  ficha.pdf='https://drive.google.com/file/d/'+id+'/view';
  const bytes=await leer('https://drive.usercontent.google.com/download?id='+id+'&export=download','pdf');
  const tabla=await leerTabla(bytes);
  if(!tabla.length)return;
  const claves=tabla.map(([k])=>clave(k));
  const restantes=ficha.specs.filter(([k])=>!claves.some(c=>c.startsWith(clave(k).replace(/^frenos$/,'freno'))));
  ficha.specs=[...tabla,...restantes].slice(0,100);
  ficha.leidoPDF=true;
  if(!ficha.tipo)ficha.tipo=claves.includes('cilindrada')?'combustion':claves.includes('bateria')?'electrica':'';
}
export async function consultarMoto(data){
  const {consulta,marca='',url}=data;
  if(typeof consulta!=='string'||clave(consulta).length<2||consulta.length>90||typeof marca!=='string'||marca.length>50)fallo('Escribe el modelo que buscas.');
  // Iniciar la consulta del fabricante en paralelo si ya conocemos la marca.
  const inicial=marca?Promise.allSettled([indiceOficial(marca)]):null;
  const resultados=await Promise.allSettled(fuentes.map((_,i)=>indice(i)));
  const items=resultados.flatMap(r=>r.value||[]);
  const generales=buscar(items,consulta,marca);
  const nombres=identificar(consulta,marca,items,generales);
  const fuentesOficiales=await (inicial||Promise.allSettled(nombres.map(indiceOficial)));
  const oficiales=buscar(fuentesOficiales.flatMap(r=>r.value||[]),consulta,marca);
  const todas=[...oficiales,...generales].sort((a,b)=>Number(!!b.oficial)-Number(!!a.oficial)||b.puntos-a.puntos);
  if(!items.length&&!todas.length)fallo('No se pudo conectar con los catálogos. Prueba más tarde o pega el resumen.');
  if(!url)return {opciones:todas.slice(0,16).map(({perfil,...item})=>item),parcial:[...resultados,...fuentesOficiales].some(r=>r.status==='rejected')};
  const item=todas.find(x=>x.url===url);
  if(!item)fallo('Busca el modelo nuevamente.');
  if(item.perfil)return fichaOficial(item).catch(()=>fallo('No se pudo importar la ficha oficial. Abre el enlace o elige otra fuente del mismo modelo.'));
  const html=await leer(item.url).catch(()=>fallo('No se pudo abrir esa ficha.'));
  const ficha=extraer(html,item);
  const {importarColores}=await import('./colores.mjs');
  const [variantes]=await Promise.all([
    importarColores(html,item,ficha,leer),
    item.i===DAVEST?completarDavest(html,ficha).catch(()=>{ficha.leidoPDF=false}):null
  ]);
  const {imagen,color,hex,...datos}=ficha;
  return {...datos,...variantes};
}
