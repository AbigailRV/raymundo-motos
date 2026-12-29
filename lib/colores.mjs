import sharp from 'sharp';

const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const rutaDavest=/^https:\/\/motosdavest\.com\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w.-]+\.(?:png|webp|jpe?g)$/i;
const atributo=(tag,k)=>tag.match(new RegExp('\\s'+k+'="([^"]*)"','i'))?.[1];
const nombre=s=>s?.replace(/&amp;/g,'&').replace(/\s+/g,' ').trim().slice(0,60);

export function coloresSomos(html){
  const lista=[];
  for(const [tag] of html.matchAll(/<button\b[^>]*class="myColorBox[^"]*"[^>]*>/gi)){
    const color=nombre(atributo(tag,'title'));
    if(!color||/\sdisabled(?:\s|=|>)/.test(tag)||lista.some(c=>c.nombre===color))continue;
    const archivo=atributo(tag,'data-color-path')?.match(/^\/images\/models\/(?:protected\/)?colors\/([\w-]+\.(?:png|webp|jpe?g))$/i)?.[1];
    const ruta='/images/models/colors/'+archivo;
    const imagen=archivo&&html.includes('"'+ruta+'"')?'https://somosmoto.pe'+ruta:undefined;
    const hex=atributo(tag,'data-color-hex')?.match(/^#[a-f0-9]{6}$/i)?.[0];
    lista.push({nombre:color,hex,imagen});
  }
  return lista;
}
export function coloresOveja(html){
  const fotos=Array.from(html.matchAll(/<img src="(https:\/\/media\.ovejanegra\.group\/productos\/[a-z0-9/-]+\.webp)" alt="[^"]*?— [^"]+"/gi),m=>m[1]);
  const lista=[];
  for(const [,li,tag] of html.matchAll(/(<li [^>]*data-img="\d+"[^>]*>)\s*(<label [^>]*class="mx-swatch"[^>]*>)/g)){
    const color=nombre(atributo(tag,'title'));
    if(color)lista.push({nombre:color,hex:li.match(/#[a-f0-9]{6}/i)?.[0],imagen:fotos[Number(atributo(li,'data-img'))]});
  }
  return lista;
}
export function coloresDavest(html){
  const texto=(html.split('class="progression-studios-short-description">')[1]||'').split('<p class="price"')[0]
    .replace(/<(del|s|strike)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<br\b[^>]*>|<\/p>/gi,'\n').replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;/g,' ').replace(/&#821[12];|&[nm]dash;/g,'–');
  const fila=texto.match(/(?:disponibles?(?: únicamente)?[ \t]+en[ \t]+(?:color(?:es)?)?|colores?[ \t]*:)[ \t:]*([^\n✅📍🎁]*)/i);
  if(!fila)return null;
  return [...new Set(fila[1].split(/\s*(?:[,;–—/]| - | y | o )\s*/i).map(nombre).filter(c=>/^[a-záéíóúñü ]{3,48}$/i.test(c)))];
}
function galeriaDavest(html){
  const fotos=[];
  for(const [,thumb,src] of html.matchAll(/<div data-thumb="([^"]+)" class="woocommerce-product-gallery__image"[^>]*>\s*<a [^>]*>\s*<img [^>]*\ssrc="([^"]+)"/gi)){
    if(rutaDavest.test(src)&&rutaDavest.test(thumb))fotos.push({src,thumb});
  }
  return fotos;
}
// En galerías sin etiquetas, estimar la pintura en la zona central, evitando los rótulos.
async function pintura(bytes){
  const pixels=await sharp(bytes,{limitInputPixels:24000000}).resize(80,80,{fit:'fill'}).flatten({background:'white'}).toColourspace('srgb').raw().toBuffer();
  const votos={};
  for(let y=21;y<59;y++)for(let x=12;x<68;x++){
    const i=3*(y*80+x),r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    const max=Math.max(r,g,b),d=max-Math.min(r,g,b);
    if(max<85||d<55||d/max<.45)continue;
    const h=((max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d)+6)%6*60;
    const tono=h<15||h>340?'rojo':h<42?'naranja':h<68?'amarillo':h<165?'verde':h<260?'azul':'morado';
    votos[tono]=(votos[tono]||0)+1;
  }
  const [tono,total]=Object.entries(votos).sort((a,b)=>b[1]-a[1])[0]||[];
  return total>=65?tono:null;
}
async function asociarDavest(html,portada,leer){
  const colores=coloresDavest(html);
  if(!colores)return [{nombre:'',imagen:portada}];
  const fotos=galeriaDavest(html);
  const lista=colores.map(color=>{
    const patron=normal(color).replace(/\s+/g,'-');
    const foto=fotos.find(f=>{
      const archivo=normal(f.src.split('/').pop()).replace(/[_.]/g,'-');
      return ('-'+archivo+'-').includes('-'+patron+'-')&&!/tablero|freno|asiento|detalle|motor|neumatico/.test(archivo);
    });
    return {nombre:color,imagen:foto?.src};
  });
  if(!lista.length||lista.every(c=>c.imagen))return lista;
  if(!fotos.length){if(lista.length===1)lista[0].imagen=portada;return lista}
  const analizar=async f=>pintura(await leer(f.thumb,'foto'));
  const tono=await analizar(fotos[0]).catch(()=>null);
  const coincide=(c,t)=>normal(c.nombre).split(' ')[0]===t;
  const principal=lista.find(c=>coincide(c,tono))||
    (!tono&&lista.find(c=>/^negro\b/i.test(c.nombre)))||(lista.length===1&&!tono?lista[0]:null);
  if(principal&&!principal.imagen){principal.imagen=portada;principal.estimada=true}
  const sinFoto=()=>lista.some(c=>!c.imagen&&/^(rojo|naranja|amarillo|verde|azul|morado)\b/i.test(c.nombre));
  for(let inicio=1;inicio<10&&inicio<fotos.length&&sinFoto();inicio+=3){
    const grupo=fotos.slice(inicio,inicio+3).filter(f=>!/tablero|freno|asiento|detalle|neumatico|cabecera/i.test(f.src));
    const tonos=await Promise.all(grupo.map(f=>analizar(f).catch(()=>null)));
    tonos.forEach((t,i)=>{
      const c=lista.find(c=>!c.imagen&&coincide(c,t));
      if(c&&!lista.some(v=>v.imagen===grupo[i].src)){c.imagen=grupo[i].src;c.estimada=true}
    });
  }
  return lista;
}
async function optimizar(bytes,limite){
  const foto=sharp(bytes,{limitInputPixels:24000000}).rotate().flatten({background:'white'});
  for(const ancho of [1200,900,640]){
    const jpg=await foto.clone().resize(ancho,ancho,{fit:'inside',withoutEnlargement:true}).jpeg({quality:86}).toBuffer();
    if(jpg.length<=limite)return 'data:image/jpeg;base64,'+jpg.toString('base64');
  }
}
export async function importarColores(html,item,ficha,leer){
  let lista=item.i===2?await asociarDavest(html,ficha.imagen,leer):item.i===1?coloresOveja(html):coloresSomos(html);
  if(!lista.length&&item.i!==2)lista=[{nombre:/^(vista principal|imagen \d+|detalle)$/i.test(ficha.color)?'':ficha.color,hex:ficha.hex,imagen:ficha.imagen}];
  if(lista.length===1&&!lista[0].imagen&&item.i!==2)lista[0].imagen=ficha.imagen;
  return prepararFotos(lista,item,leer);
}
export async function prepararFotos(lista,item,leer){
  const limite=Math.min(1100000,2800000/Math.max(1,lista.length));
  // Respetar el límite de 12 variantes y el tamaño máximo de respuesta.
  const colores=[];
  for(let i=0;i<Math.min(lista.length,12);i+=3){
    colores.push(...await Promise.all(lista.slice(i,Math.min(i+3,12)).map(async({nombre,hex,imagen,estimada})=>{
      const c={nombre,hex,estimada};
      if(!imagen)return c;
      try{
        const bytes=await leer(imagen,'foto').catch(e=>{
          if(item.i!==0)throw e;
          return leer(imagen.replace('/models/colors/','/models/thumbnails/colors/'),'foto');
        });
        c.foto=await optimizar(bytes,limite);
      }catch{/* Una foto ausente no impide importar el resto de la ficha. */}
      return c;
    })));
  }
  return {colores,omitidos:Math.max(0,lista.length-12)};
}
