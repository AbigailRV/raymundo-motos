import {createHmac,timingSafeEqual} from 'node:crypto';
import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {responderMoto} from '../lib/asistente.mjs';

const access='private',dia=86400000;
const firma=(clave,dato)=>createHmac('sha256',clave).update(dato).digest('hex');
const igual=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
async function leer(ruta){
  const r=await get(ruta,{access,useCache:false});
  return r&&{valor:await new Response(r.stream).json(),etag:r.blob.etag.replace(/^W\//,'')};
}
// Reservar el ID antes de contestar. No guardar teléfonos ni conversaciones.
async function reservar(id,chat,texto,marcas,humano){
  const ruta='raymundo/whatsapp.json';
  for(let intento=0;intento<4;intento++){
    const r=await leer(ruta),ahora=Date.now();
    const registro=r?.valor||{ids:{},chats:{}};
    for(const [k,v] of Object.entries(registro.ids))if(v<ahora)delete registro.ids[k];
    for(const [k,v] of Object.entries(registro.chats))if(v.hasta<ahora)delete registro.chats[k];
    const previo=registro.chats[chat];
    if(registro.ids[id]||(!humano&&previo?.pausa))return;
    const respuesta=humano?{pausa:true}:responderMoto(texto,marcas,previo?.modelo);
    registro.ids[id]=ahora+dia;
    registro.chats[chat]={modelo:respuesta.modelo,pausa:!!respuesta.pausa,hasta:ahora+(respuesta.pausa?dia:900000)};
    try{
      await put(ruta,JSON.stringify(registro),{access,contentType:'application/json',allowOverwrite:!!r,ifMatch:r?.etag});
      return respuesta.texto;
    }catch(e){if(!(e instanceof BlobPreconditionFailedError)||intento===3)throw e}
  }
}
export default async function handler(req,res){
  const {WA_VERIFY_TOKEN:verificar,WA_APP_SECRET:secreto,WA_PHONE_ID:telefono,WA_ACCESS_TOKEN:token,WA_GRAPH_VERSION:version='v24.0'}=process.env;
  res.setHeader('Cache-Control','no-store');
  const fin=(n,body='')=>{res.statusCode=n;res.end(body)};
  if(req.method==='GET'){
    const q=req.query;
    if(!verificar||q['hub.mode']!=='subscribe'||!igual(q['hub.verify_token'],verificar)||typeof q['hub.challenge']!=='string')return fin(403);
    res.setHeader('Content-Type','text/plain');
    return fin(200,q['hub.challenge']);
  }
  if(req.method!=='POST')return fin(405);
  if(!secreto||!token||!/^\d+$/.test(telefono)||!/^v\d+\.\d+$/.test(version))return fin(503);
  try{
    const partes=[];let n=0;
    for await(const parte of req){n+=parte.length;if(n>1000000)return fin(413);partes.push(Buffer.from(parte))}
    const raw=Buffer.concat(partes);
    if(!igual(req.headers['x-hub-signature-256'],'sha256='+firma(secreto,raw)))return fin(403);
    const evento=JSON.parse(raw);
    if(evento.object!=='whatsapp_business_account')return fin(200);
    let tienda;
    for(const entrada of evento.entry||[])for(const cambio of entrada.changes||[]){
      const v=cambio.value,humano=cambio.field==='smb_message_echoes';
      if((!humano&&cambio.field!=='messages')||v?.metadata?.phone_number_id!==telefono)continue;
      for(const m of (humano?v.message_echoes:v.messages)||[]){
        const contacto=humano?m.to:m.from;
        if(!m.id||!/^\d{7,15}$/.test(contacto)||contacto===v.metadata.display_phone_number?.replace(/\D/g,''))continue;
        const edad=Date.now()-Number(m.timestamp)*1000;
        if(!(edad>=-60000&&edad<dia-60000))continue;
        if(!humano&&(m.type!=='text'||!m.text?.body?.trim()))continue;
        tienda??=(await leer('raymundo/tienda.json'))?.valor;
        if(!tienda||process.env.WA_ENABLED!=='true')return fin(200);
        const texto=await reservar(firma(secreto,m.id),firma(secreto,contacto),m.text?.body?.slice(0,1500),tienda.marcas,humano);
        if(!texto)continue;
        const r=await fetch('https://graph.facebook.com/'+version+'/'+telefono+'/messages',{
          method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
          signal:AbortSignal.timeout(8000),
          body:JSON.stringify({messaging_product:'whatsapp',to:contacto,type:'text',text:{body:texto,preview_url:false}})
        });
        if(!r.ok){console.error('WhatsApp HTTP',r.status);return fin(502)}
      }
    }
    return fin(200);
  }catch(e){console.error('WhatsApp',e.name);return fin(503)}
}
