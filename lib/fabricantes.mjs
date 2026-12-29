import {load} from 'cheerio/slim';
import {sitios,accesoPublico,descubrirWeb,leer} from './logo-oficial.mjs';
import {prepararFotos} from './colores.mjs';

const entradas={
  honda:'motos.honda.com.pe/product-sitemap.xml',bajaj:'www.bajajauto.com/es-pe/',
  greenline:'www.glperu.com/sitemap.xml'
};
const extras={bajaj:['cdn.bajajauto.com','legacy.bajajauto.com'],ssenda:['cdn.sanity.io'],suzuki:['i0.wp.com','suzukimotos.pe']};
const cache=new Map();
const texto=s=>String(s??'').replace(/\s+/g,' ').trim();
const clave=s=>texto(s).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
const limpiar=s=>texto(s).replace(/[-_]+/g,' ').trim();

export function identificar(consulta,marca,items,coincidencias){
  if(marca)return [marca];
  const q=clave(consulta).replace(/^motos/,'');
  const nombres=[...new Set([...sitios.keys(),...items.map(x=>x.marca)])].sort((a,b)=>b.length-a.length);
  const directa=nombres.find(n=>q.startsWith(clave(n)));
  if(directa)return [directa];
  const marcas=[...new Set(coincidencias.filter(x=>!x.aproximada).map(x=>x.marca))];
  if(marcas.length)return marcas.slice(0,3);
  const palabras=consulta.trim().split(/\s+/);
  return palabras.length>1?[palabras[0]]:[];
}
function ruta(src,base,hosts){
  if(!src||src.length>1300)return;
  try{
    const u=new URL(src,base);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.includes(u.hostname))return;
    u.hash='';
    return u.href;
  }catch{}
}
async function recurso(url,perfil,signal,foto=false){
  let u=new URL(url);
  for(let i=0;i<4;i++){
    if(!ruta(u.href,u,perfil.hosts))throw Error();
    let body,tipo;
    if(perfil.dinamico){
      const r=await accesoPublico(u,signal);
      body=r.body;tipo=r.tipo;
    }else{
      const r=await fetch(u.href,{signal,redirect:'manual'});
      if([301,302,303,307,308].includes(r.status)){
        u=new URL(r.headers.get('location'),u);continue;
      }
      if(!r.ok)throw Error();
      body=r.body;tipo=r.headers.get('content-type')||'';
    }
    if(foto&&tipo&&!/^(?:image\/(png|jpeg|webp|avif)|application\/octet-stream)\b/i.test(tipo))throw Error();
    const bytes=await leer(body,foto?3800000:4000000);
    // Algunos visores sirven WebP como .png y sin Content-Type.
    if(foto&&!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&
      bytes.subarray(0,3).toString('hex')!=='ffd8ff'&&bytes.toString('ascii',8,12)!=='WEBP'&&
      bytes.toString('ascii',4,12)!=='ftypavif')throw Error();
    return foto?bytes:bytes.toString('utf8');
  }
  throw Error();
}
function modeloRuta(u,marca){
  let path=u.pathname.replace(/\/$/,'');
  if(marca==='yamaha')path=path.replace(/\/cotiza$/,'');
  const patrones={honda:/^\/producto\//,bajaj:/^\/es-pe\/motocicletas\//,yamaha:/-6\d{5}$/,ssenda:/^\/motos\/[^/]+\//,fenco:/^\/producto\//,greenline:/^\/producto\/.*greenline-/};
  if(patrones[marca]&&!patrones[marca].test(path))return;
  if(/(?:accesorio|categoria|category|contact|noticia|blog|post-|wp-|manual|repuesto|cotiza|financia|promocion|evento|oferta|garantia|dealer|news|\.(pdf|jpg|png|webp))|\/20\d\d\//i.test(path))return;
  const nombre=limpiar(path.split('/').pop().replace(/\.html?$/,'').replace(/-6\d{5}$/,'').replace(/^(nueva?|nuevo|producto|moto)-/,'').replace(/^.*?greenline-/,''));
  if(!nombre||nombre.length>75||(!patrones[marca]&&!/\d/.test(nombre)&&!/(\/motos?\/|\/models?\/|\/productos?\/|\/motorcycles?\/)/i.test(path)))return;
  if(marca==='yamaha')u.pathname=path;
  return nombre.toUpperCase();
}
export async function indiceOficial(nombre){
  const marca=clave(nombre);
  if(!marca||marca==='davest'||Object.hasOwn(Object.prototype,marca))return [];
  if(cache.get(marca)?.hasta>Date.now())return cache.get(marca).items;
  const signal=AbortSignal.timeout(9500);
  const datos=sitios.get(marca);
  const url=datos?'https://'+(entradas[marca]||datos[0]):await descubrirWeb(nombre,signal,async(u,signal)=>fetch(u.href,{signal,redirect:'error'}));
  if(!url)return [];
  const base=new URL(url),hosts=[base.hostname,base.hostname.replace(/^www\./,'')];
  const perfil={dinamico:!datos,hosts:[...hosts,...(datos?.slice(1)||[]),...(extras[marca]||[])]};
  const encontrados=new Map();
  async function explorar(pagina){
    const html=await recurso(pagina,perfil,signal);
    const $=load(html,{xmlMode:pagina.endsWith('.xml')});
    $('a[href],url > loc').each((_,e)=>{
      const href=ruta($(e).attr('href')||$(e).text(),pagina,hosts);
      if(!href||encontrados.size>=800)return;
      const u=new URL(href);
      if(u.search)return;
      const modelo=modeloRuta(u,marca);
      if(!modelo||encontrados.has(clave(modelo)))return;
      encontrados.set(clave(modelo),{i:3,marca,modelo,url:u.href,fuente:base.hostname.replace(/^www\./,''),oficial:true,perfil});
    });
  }
  await explorar(base.href);
  if(!encontrados.size&&!base.pathname.endsWith('.xml'))await explorar(base.origin+'/sitemap.xml');
  const items=[...encontrados.values()];
  if(items.length){
    if(cache.size>=60)cache.delete(cache.keys().next().value);
    cache.set(marca,{items,hasta:Date.now()+1800000});
  }
  return items;
}

const tono=s=>texto(s).toLowerCase().replace(/^(roj|negr|blanc|amarill|morad)a\b/i,'$1o').replace(/^./,l=>l.toUpperCase());
const tecnica=/^(motor|potencia|cilindr|sistema|torque|par m|transmisi|capacidad|combustible|velocidad|arranque|freno|suspensi|delanter|traser|llanta|neum|peso|alto|ancho|largo|altura|longitud|dimensi|autonom|bater|carga|tiempo|refriger|enfriamiento|tipo|distancia|rendimiento|embrague|di.metr|desplazamiento|m.x\.|tama.o|voltaje)/i;
export function extraerOficial(html,item){
  const {marca,perfil,url}=item,$=load(html),datos=new Map(),colores=[];
  const imagen=src=>ruta(src,url,perfil.hosts);
  function agregar(k,v){
    k=texto(k).replace(/:$/,'');v=texto(v);
    if(!k||!v||k.length>65||v.length>260||datos.size>=100||/^(color(es)?|modelo|marca|precio|cotizar|compra|garantía)$/i.test(k))return;
    if(!datos.has(k))datos.set(k,v);
  }
  function color(n,src,hex){
    const nombre=tono(n).slice(0,60),foto=imagen(src);
    if(!nombre&&!foto)return;
    const anterior=colores.find(c=>clave(c.nombre)===clave(nombre));
    if(anterior){anterior.imagen||=foto;return}
    colores.push({nombre,imagen:foto,hex:/^#[\da-f]{6}$/i.test(hex)?hex:undefined});
  }
  let portada,nombre=item.modelo,precio;
  for(const e of $('script[type="application/ld+json"]').toArray()){
    let obj;
    try{obj=JSON.parse($(e).html())}catch{continue}
    const p=[obj,...[obj['@graph'],obj].filter(Array.isArray).flat()].find(x=>['Product','ProductGroup'].includes(x?.['@type']));
    if(!p)continue;
    const foto=Array.isArray(p.image)?p.image[0]:p.image;
    portada=imagen(foto?.url||foto);
    if(typeof p.name==='string'&&p.name.length<=90)nombre=p.name;
    if(p.offers?.priceCurrency==='PEN'&&Number(p.offers.price)>0)precio='S/ '+Number(p.offers.price);
    for(const a of [p.additionalProperty].flat())if(a?.name&&a.value)agregar(a.name,a.value);
    for(const v of [p.hasVariant].flat())if(typeof v?.color==='string')color(v.color,v.image?.url||v.image);
    if(!colores.length)for(const n of [p.color].flat())if(typeof n==='string')color(n);
    break;
  }
  $('script,style,nav,footer').remove();
  $('tr').each((_,e)=>{
    const c=$(e).children('th,td');
    if(c.length===2&&(tecnica.test(texto(c.first().text()))||marca==='suzuki'))agregar(c.first().text(),c.last().text());
  });
  $('dt').each((_,e)=>agregar($(e).text(),$(e).next('dd').text()));
  $('.specification-block li').each((_,e)=>{
    const k=texto($(e).find('span').first().text());
    agregar(k,texto($(e).text()).slice(k.length).replace(/^\s*-\s*/,''));
  });
  if(marca==='honda'){
    $('.mkdf-iwt-title-text').each((_,e)=>{
      const k=$(e).parent().next('p').text();
      if(tecnica.test(texto(k)))agregar(k,$(e).text());
    });
    $('button[data-image]').each((_,e)=>color($(e).next('p').text(),$(e).attr('data-image')));
    $('.color--button[data-name]').each((_,e)=>color($(e).attr('data-name'),$(e).hasClass('active')?portada:null));
  }
  if(marca==='suzuki')$('.ue-content-title').each((_,e)=>{
    const n=texto($(e).text()).match(/\b(?:roj[oa]|azul|negr[oa]|gris|blanc[oa]|verde|amarill[oa]|plata|naranja)\b.*/i)?.[0];
    if(n)color(n,$(e).parent().parent().find('img').first().attr('src'));
  });
  if(marca==='hero')$('[data-main-image-url]').each((_,e)=>{
    const src=$(e).attr('data-main-image-url');
    const n=src.split('/').at(-2);
    if(!/^\d+$/.test(n))color(n,src);
  });
  if(marca==='bajaj'){
    $('[aria-label^="Variant Color"]').each((_,e)=>{
      const carpeta=$(e).attr('onclick')?.match(/changeExteriorSetHandler\(this,\s*['"](\/es-pe\/[-\w/]+)['"]/i)?.[1];
      color($(e).attr('aria-label').replace(/^Variant Color\s*-\s*/i,''),carpeta?'https://cdn.bajajauto.com'+carpeta+'/00.png':null);
    });
    portada||=imagen($('img[src*="product-detail-page-banners"]').first().attr('src'));
  }
  if(marca==='yamaha'||marca==='ssenda'){
    const raw=html.replaceAll('\\"','"');
    for(const [,arr] of raw.matchAll(/"(?:colors|colores)":(\[\{[^\[\]]{1,16000}\}\])/g)){
      let variantes;
      try{variantes=JSON.parse(arr)}catch{continue}
      if(!variantes.some(c=>c.photo||c.imagenPng))continue;
      for(const c of variantes){
        const basicos={'#ff0000':'Rojo','#000000':'Negro','#ffffff':'Blanco','#0000ff':'Azul'};
        color(c.label||c.nombre||basicos[c.hex?.toLowerCase()]||c.hex,c.photo||c.imagenPng,c.hex);
      }
      break;
    }
    $('p[title]').each((_,e)=>{
      const par=$(e).parent().parent().find('p[title]');
      if(par.length===2&&par[0]===e)agregar(par.first().text(),par.last().text());
    });
  }
  if(marca==='ronco'||marca==='nexus'){
    $('.elementor-counter-number').each((_,e)=>{
      let bloque=$(e).parent();
      for(let i=0;i<6;i++,bloque=bloque.parent()){
        const k=texto(bloque.text()).match(/(cilindraje|potencia|torque|capacidad de combustible)$/i)?.[0];
        if(!k)continue;
        const copia=bloque.clone();
        copia.find('[data-to-value]').each((_,c)=>$(c).text($(c).attr('data-to-value')));
        agregar(k,texto(copia.text()).slice(0,-k.length));break;
      }
    });
  }
  $('.mcard-sp-pro-spec-text').each((_,e)=>{
    const k=$(e).find('span').text(),v=$(e).find('strong').text();
    if(/^colores$/i.test(k))v.split(',').forEach(n=>color(n));
    else agregar(k,v);
  });
  $('li,h5').each((_,e)=>{
    const m=texto($(e).text()).match(/^([^:]{2,60}):\s*(.{1,160})$/);
    if(m&&tecnica.test(m[1]))agregar(m[1],m[2]);
  });
  portada||=imagen($('.woocommerce-product-gallery__image img').first().attr('src')||$('meta[property="og:image"]').attr('content'));
  if(portada&&!/logo|favicon/i.test(portada)&&!colores.some(c=>c.imagen)){
    const n=portada.match(/(?:-|_)(rojo|negro|azul|blanco|verde|gris)\b/i)?.[1];
    if(!colores.length)color(n,portada);
    else{
      const c=colores.find(c=>n&&clave(c.nombre).startsWith(clave(n)))||colores[0];
      c.imagen=portada;c.estimada=colores.length>1&&!n;
    }
  }
  const specs=[...datos];
  const tipo=specs.some(([k,v])=>/cilindr|desplazamiento/i.test(k)||/\d\s*cc\b/i.test(v))?'combustion':
    specs.some(([k])=>/autonom|tiempo de carga/i.test(k))?'electrica':'';
  const titulo=texto($('h1').first().text());
  if(titulo&&titulo.length<=75&&clave(titulo).includes(clave(item.modelo)))nombre=titulo;
  return {nombre:texto(nombre).slice(0,90),precio,specs,tipo,colores};
}

export async function fichaOficial(item){
  const signal=AbortSignal.timeout(14000);
  const html=await recurso(item.url,item.perfil,signal);
  const {colores,...ficha}=extraerOficial(html,item);
  if(item.marca==='honda'&&colores.some(c=>!c.imagen)){
    // Leer solo la configuración del visor de la ficha, sin ejecutar código remoto.
    const visor=html.match(/<script[^>]+src=["'](https:\/\/cdn-motos-honda\.b-cdn\.net\/wp-content\/themes\/grandprix-child\/resources\/overviews\/[^"']+\/main-overview[^"']*\.js[^"']*)["']/i)?.[1];
    if(visor){
      const js=await recurso(visor,item.perfil,AbortSignal.timeout(3500)).catch(()=>'');
      for(const [,id,path,prefijo,ext] of js.matchAll(/getElementById\(["']color-([a-z]+)["']\),\s*imagePath:\s*["'](\/wp-content\/[\w/-]+\/)["'],\s*filePrefix:\s*["']([\w-]+)["'],\s*fileExtension:\s*["'](\.(?:png|webp|jpg))["']/gi)){
        const c=colores.find(x=>clave(x.nombre)===id);
        if(c&&!c.imagen)c.imagen='https://cdn-motos-honda.b-cdn.net'+path+prefijo+'01'+ext;
      }
    }
  }
  const fotos=await prepararFotos(colores,item,url=>recurso(url,item.perfil,signal,true));
  if(!ficha.specs.length&&!fotos.colores.some(c=>c.foto))throw Error();
  return {...ficha,...fotos};
}
