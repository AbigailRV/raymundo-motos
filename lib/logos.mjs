const fallo=mensaje=>{throw Object.assign(new Error(mensaje),{status:400})};
export async function buscarLogos(nombre){
  if(typeof nombre!=='string'||nombre.length>50)fallo('Revisa el nombre de la marca.');
  const palabras=nombre.match(/[\p{L}\p{N}]+/gu);
  if(!palabras)fallo('Escribe primero el nombre de la marca.');
  const url=new URL('https://commons.wikimedia.org/w/api.php');
  url.search=new URLSearchParams({action:'query',generator:'search',gsrsearch:'intitle:"'+palabras.join(' ')+'" intitle:logo',
    gsrnamespace:'6',gsrlimit:'20',prop:'imageinfo',iiprop:'url',iiurlwidth:'500',format:'json'});
  let datos;
  try{
    const r=await fetch(url,{headers:{'User-Agent':'RaymundoMotos/1.0 (https://raymundo-motos.vercel.app/)'},signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error();
    datos=await r.json();
    if(datos.error)throw Error();
  }catch{fallo('No pudimos consultar Wikimedia Commons. Vuelve a intentar o sube el logo.')}
  const logos=Object.values(datos.query?.pages||{}).flatMap(p=>{
    const info=p.imageinfo?.[0];
    if(!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(info?.thumburl)||!/^https:\/\/commons\.wikimedia\.org\//.test(info.descriptionurl))return [];
    const titulo=p.title.replace(/^File:/,'').replace(/\.[^.]+$/,'');
    if(!/logo/i.test(titulo))return [];
    const orden=(/motor|moto\b/i.test(titulo)?-30:0)+p.index;
    return [{titulo,imagen:info.thumburl,fuente:info.descriptionurl,orden}];
  }).sort((a,b)=>a.orden-b.orden).slice(0,6);
  return {logos};
}
