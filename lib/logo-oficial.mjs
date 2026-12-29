import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import sharp from 'sharp';

// Portadas de fabricantes y de sus divisiones locales, con sus CDN de imágenes.
export const sitios=new Map(Object.entries({
  greenline:['www.glperu.com'],
  zontes:['zontes.co.uk'],
  triumph:['www.triumphmotorcycles.com','www.triumphmotorcycles.co.uk'],
  husqvarna:['www.husqvarna-motorcycles.com/es-pe.html'],
  tailg:['www.tailg.com'],
  sym:['www.sym-global.com'],
  davest:['motosdavest.com'],
  honda:['motos.honda.com.pe','cdn-motos-honda.b-cdn.net'],
  yamaha:['www.yamaha-motor.com.pe','stgmkpprd.blob.core.windows.net'],
  suzuki:['www.suzukimotos.pe'],
  kamax:['es.kamaxgroup.com','www.kamaxgroup.com'],
  fenco:['fencomotos.com'],
  bajaj:['www.bajajauto.com','bau-p-001.sitecorecontenthub.cloud'],
  ktm:['www.ktm.com/es-pe.html'],
  ducati:['www.ducati.com/ww/en/home'],
  cfmoto:['www.cfmoto.com/global'],
  kawasaki:['www.kawasaki.com/en-us/'],
  royalenfield:['www.royalenfield.com/in/en/home/'],
  ssenda:['www.ssenda.com'],
  haojue:['www.haojue.com','cdn.haojue.com'],
  hero:['heromotos.com.pe'],
  zonsen:['www.zonsenmotor.com'],
  ronco:['roncomotors.com'],
  nexus:['nexusmotos.com'],
  yangzu:['www.chinayangzu.com']
}));

// Rutas publicadas por la propia marca, por si la portada requiere JavaScript.
const directos=new Map([
  ['yamaha','https://stgmkpprd.blob.core.windows.net/yamaha-peru-strapi/uploads/Yamaha_Logo_11a5ad2695.png'],
  ['ducati','https://www.ducati.com/assets/images/logo_ducati.png']
]);

export async function leer(res,max,parcial=false){
  let n=0;
  const partes=[];
  for await(const parte of res){
    if(parcial&&n+parte.length>max){partes.push(parte.subarray(0,max-n));break}
    n+=parte.length;
    if(n>max)throw Error('Archivo demasiado grande');
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

// Una dirección aportada por el editor solo puede acceder a HTTPS público.
// Fijamos la IP verificada para la conexión y no seguimos redirecciones.
export async function accesoPublico(url,signal,saltos=0){
  if(url.protocol!=='https:'||url.port||url.username||url.password||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname))throw Error();
  const {address}=await lookup(url.hostname,{family:4});
  const [a,b]=address.split('.').map(Number);
  if([0,10,127].includes(a)||a>=224||a===100&&b>=64&&b<=127||a===169&&b===254||
     a===172&&b>=16&&b<=31||a===192&&[0,88,168].includes(b)||a===198&&[18,19,51].includes(b)||a===203&&b===0)throw Error();
  return new Promise((resolve,reject)=>{
    get(url,{signal,headers:{'User-Agent':'RaymundoMotos/1.0 (https://raymundo-motos.vercel.app/)','Accept':'text/html,image/*'},agent:false,family:4,lookup:(_h,_o,cb)=>cb(null,address,4)},res=>{
      if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location&&saltos<3){
        res.destroy();
        try{
          const destino=new URL(res.headers.location,url);
          if(destino.hostname.replace(/^www\./,'')!==url.hostname.replace(/^www\./,''))throw Error();
          resolve(accesoPublico(destino,signal,saltos+1));
        }catch{reject(Error())}
        return;
      }
      if(res.statusCode!==200){res.destroy();reject(Error());return}
      resolve({url,body:res,tipo:res.headers['content-type']||''});
    }).on('error',reject);
  });
}

function candidatos(html,base,permitidos,marca){
  const urls=new Map();
  function agregar(src,puntos){
    if(!src||src.length>1000)return;
    try{
      const u=new URL(src.replaceAll('&amp;','&'),base);
      if(u.protocol!=='https:'||u.username||u.password||!permitidos.has(u.origin))return;
      if(/white|blanco|negativo/i.test(src))puntos-=4;
      if(/pin[%_-]|scrambler|sponsor|partner|dealer|payment|facebook|instagram|whatsapp|paypal|visa\b/i.test(src))return;
      if(!urls.has(u.href)||urls.get(u.href)<puntos)urls.set(u.href,puntos);
    }catch{}
  }
  for(const [tag] of html.matchAll(/<img\b[^>]*>/gi)){
    const src=tag.match(/\s(?:data-)?src=["']([^"']+)/i)?.[1];
    if(!src)continue;
    const propia=src.toLowerCase().includes(marca);
    if(/logo/i.test(src)||/\b(?:class|alt|id)=["'][^"']*\blogo\b/i.test(tag)||propia&&marca==='fenco')
      agregar(src,(/logo/i.test(src)?8:4)+(propia?2:0));
  }
  // Algunas portadas cargan la cabecera desde JSON en vez de una etiqueta img.
  const limpio=html.replaceAll('&#34;','"').replaceAll('\\"','"').replaceAll('\\/','/');
  for(const [,src] of limpio.matchAll(/"logo"\s*:\s*"([^"]+)"/gi))agregar(src,11);
  for(const [,src] of limpio.matchAll(/["']((?:https:\/\/|\/)[^"'<>\s]{0,240}logo[^"'<>\s]{0,100}\.(?:png|svg|webp|jpg))["']/gi)){
    if(!/favicon|faveicon/i.test(src)&&src.toLowerCase().includes(marca))agregar(src,9);
  }
  if(!urls.size)for(const [tag] of html.matchAll(/<link\b[^>]*>/gi)){
    const px=Number(tag.match(/sizes=["'](\d+)x/i)?.[1]);
    if(px>=96&&/rel=["'](?:apple-touch-)?icon/i.test(tag))agregar(tag.match(/href=["']([^"']+)/i)?.[1],px);
  }
  return [...urls].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([src])=>new URL(src));
}

export async function logoOficial(marca,web,signal,consultar){
  const datos=sitios.get(marca);
  if(!web&&!datos)return [];
  const base=new URL(web?(/^https?:\/\//i.test(web)?web:'https://'+web):'https://'+datos[0]);
  const permitidos=new Set([base.origin]);
  if(!web)for(const host of datos.slice(1))permitidos.add('https://'+host);
  async function abrir(url){
    if(web)return accesoPublico(url,signal);
    const res=await consultar(url,signal);
    return {body:res.body,tipo:res.headers.get('content-type')||''};
  }
  const urls=[];
  try{
    const pagina=await abrir(base);
    const html=(await leer(pagina.body,3500000,true)).toString('utf8');
    if(pagina.url)permitidos.add(pagina.url.origin);
    urls.push(...candidatos(html,pagina.url||base,permitidos,marca));
  }catch{if(web||!directos.has(marca))return []}
  if(!web&&directos.has(marca)&&!urls.some(u=>u.href===directos.get(marca)))urls.push(new URL(directos.get(marca)));
  for(const url of urls){
    try{
      const {body,tipo}=await abrir(url);
      const bytes=await leer(body,3000000);
      if(!/^image\/(png|jpeg|webp|gif|svg\+xml|avif)\b/i.test(tipo))continue;
      const logo=sharp(bytes,{limitInputPixels:16000000});
      const {width,height,format}=await logo.metadata();
      if(width<32||height<12)continue;
      // Los SVG externos simples solo se entregan como píxeles PNG.
      if(web&&format==='svg'&&(bytes.length>500000||/<!ENTITY|<script|<foreignObject|@import|(?:href|url)\s*[=(]\s*["']?(?!#)[a-z/]/i.test(bytes.toString())))continue;
      const png=await logo.resize(600,400,{fit:'inside',withoutEnlargement:format!=='svg'}).ensureAlpha().png().toBuffer();
      const {channels}=await sharp(await sharp(png).flatten({background:'white'}).png().toBuffer()).stats();
      const oscuro=channels.slice(0,3).every(c=>c.min>220);
      const imagen=oscuro?await sharp(png).flatten({background:'#171717'}).png().toBuffer():png;
      return [{titulo:(web?'Web indicada':'Web oficial')+(/favicon|faveicon|touch-icon/i.test(url.pathname)?' (icono)':'')+' · '+base.hostname.replace(/^www\./,''),imagen:'data:image/png;base64,'+imagen.toString('base64'),fuente:base.href,orden:-200}];
    }catch{if(signal.aborted)break}
  }
  return [];
}

// P856 es el sitio oficial indicado en la ficha de la organización en Wikidata.
export async function descubrirWeb(nombre,signal,consultar){
  const clave=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const marca=clave(nombre);
  if(sitios.has(marca))return;
  async function consultarDatos(params){
    const url=new URL('https://www.wikidata.org/w/api.php');
    url.search=new URLSearchParams({...params,format:'json'});
    return (await consultar(url,signal)).json();
  }
  for(const search of new Set([nombre,marca===nombre?nombre+' motor':marca])){
    const datos=await consultarDatos({action:'wbsearchentities',search,language:'en',limit:15});
    const entidad=datos.search?.find(e=>{
      if(!/^Q\d+$/.test(e.id)||!/motorcycle|motorbike|scooter|motor vehicle|motociclet|automobile|electric bike/i.test(e.description)||
        !/manufacturer|company|brand|producer|group|fabricante|marca/i.test(e.description))return false;
      return [e.label,e.match?.text,...(e.aliases||[])].some(s=>s&&[marca,marca+'motor',marca+'motors',marca+'group',marca+'motorcycles',marca+'motorcompany'].includes(clave(s)));
    });
    if(!entidad)continue;
    const {claims}=await consultarDatos({action:'wbgetclaims',entity:entidad.id,property:'P856'});
    for(const c of claims?.P856||[]){
      const valor=c.mainsnak?.datavalue?.value;
      if(c.rank==='deprecated'||typeof valor!=='string'||!/^https?:\/\//i.test(valor))continue;
      const url=new URL(valor);
      if(url.username||url.password||url.port||!url.hostname.includes('.'))continue;
      url.protocol='https:';
      return url.href;
    }
  }
}
