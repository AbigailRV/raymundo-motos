import {logoOficial,descubrirWeb} from './logo-oficial.mjs';
import sharp from 'sharp';

const fallo=mensaje=>{throw Object.assign(new Error(mensaje),{status:400})};
const locales='advance asya b52 bajaj davest fenco greenline honda kamax nexus ronco suzuki yamaha yangzu zongshen zontes'.split(' ');
const normalizar=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const clave=s=>normalizar(s).replaceAll(' ','');
const origen='https://somosmoto.pe/';
async function consultar(url,signal){
  const r=await fetch(url,{signal,redirect:'error',headers:{'User-Agent':'RaymundoMotos/1.0 (https://raymundo-motos.vercel.app/)'}});
  if(!r.ok)throw Error();
  return r;
}

async function somosMoto(marca,signal){
  const html=await (await consultar(origen,signal)).text();
  for(const [tag] of html.matchAll(/<img\b[^>]*>/gi)){
    const nombre=tag.match(/\balt=["']Motos ([^"']+)["']/i)?.[1];
    if(!nombre||clave(nombre)!==marca)continue;
    const ruta=tag.match(/\bsrc=["'](\/images\/makes\/logos\/[\w-]+\.(?:png|webp|jpe?g))["']/i)?.[1];
    if(!ruta)continue;
    // El directorio no permite copiar imágenes directamente al canvas del panel.
    const r=await consultar(new URL(ruta,origen),signal);
    const partes=[];
    let total=0;
    for await(const parte of r.body){
      total+=parte.length;
      if(total>3000000)throw Error();
      partes.push(parte);
    }
    const png=await sharp(Buffer.concat(partes),{limitInputPixels:16000000})
      .resize(600,600,{fit:'inside',withoutEnlargement:true}).png().toBuffer();
    return [{titulo:nombre+' · Somos Moto',imagen:'data:image/png;base64,'+png.toString('base64'),fuente:origen+ruta.slice(1),orden:-90}];
  }
  return [];
}

async function wiki(host,consulta,marca,signal){
  const url=new URL('https://'+host+'/w/api.php');
  url.search=new URLSearchParams({action:'query',generator:'search',gsrsearch:'intitle:"'+consulta+'" intitle:logo',
    gsrnamespace:'6',gsrlimit:'40',prop:'imageinfo',iiprop:'url',iiurlwidth:'500',format:'json'});
  const datos=await (await consultar(url,signal)).json();
  if(datos.error)throw Error();
  return Object.values(datos.query?.pages||{}).flatMap(p=>{
    const info=p.imageinfo?.[0];
    if(!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(info?.thumburl)||!/^https:\/\/(commons\.wikimedia\.org|(?:en|es)\.wikipedia\.org)\//.test(info.descriptionurl))return [];
    const titulo=p.title.replace(/^[^:]+:/,'').replace(/\.[^.]+$/,'');
    const texto=normalizar(titulo);
    if(!/logo|wordmark|logotipo|emblem|isotipo/.test(texto)||!clave(texto).includes(marca))return [];
    if(/\b(finance|finserv|bank|insurance|soccer|football|baseball|frontale|thunders|city|prefecture|ku|rear|front|sedan|hatchback|automobile|cars?|rallye)\b/.test(texto))return [];
    const moto=/motor|moto\b|racing|bike|scooter/.test(texto);
    if(/\.jpe?g$/i.test(p.title)&&!moto)return [];
    const exacto=clave(texto.replace(/logotipo|logo|wordmark|emblem|isotipo|\d{4}/g,''))===marca;
    const orden=(moto?-30:0)+(exacto?-35:0)+texto.length/2+(p.index||0);
    return [{titulo,imagen:info.thumburl,fuente:info.descriptionurl,orden}];
  });
}

export async function buscarLogos(nombre,web=''){
  if(typeof web!=='string'||web.length>500)fallo('Revisa la dirección web.');
  web=web.trim();
  if(typeof nombre!=='string'||nombre.length>50)fallo('Revisa el nombre de la marca.');
  const original=normalizar(nombre);
  if(!original)fallo('Escribe primero el nombre de la marca.');
  const corto=original.replace(/^moto /,'').replace(/\b(motos|motors?|motorcycles?|motocicletas?|peru|logo|logotipo)\b/g,' ').trim().replace(/ +/g,' ')||original;
  const marca=clave(corto),logos=[];
  if(locales.includes(marca)){
    const imagen='/img/marcas/'+marca+'.webp';
    logos.push({titulo:corto.toUpperCase()+' · Tienda',imagen,fuente:imagen,orden:-100});
  }
  const signal=AbortSignal.timeout(9000);
  let sitio;
  async function oficial(){
    sitio=await descubrirWeb(corto,signal,consultar);
    const lista=await logoOficial(marca,sitio||'',signal,consultar);
    if(sitio)for(const logo of lista)logo.titulo=logo.titulo.replace('Web indicada','Web oficial');
    return lista;
  }
  const fuentes=await Promise.allSettled([
    oficial(),
    ...(web?[logoOficial(marca,web,signal,consultar)]:[]),
    somosMoto(marca,signal),
    wiki('commons.wikimedia.org',corto,marca,signal),
    wiki('en.wikipedia.org',marca,marca,signal),
    wiki('es.wikipedia.org',corto,marca,signal)
  ]);
  for(const f of fuentes)if(f.status==='fulfilled')logos.push(...f.value);
  if(!sitio&&!logos.length&&fuentes.slice(-4).every(f=>f.status==='rejected'))fallo('No pudimos consultar las fuentes. Inténtalo de nuevo o sube el logo.');
  const vistos=new Set();
  return {sitio,logos:logos.sort((a,b)=>a.orden-b.orden).filter(l=>{
    const id=l.fuente.split('?')[0];
    if(vistos.has(id))return false;
    vistos.add(id);
    return true;
  }).slice(0,12)};
}
