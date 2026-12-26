import {responderMoto} from '../lib/asistente.mjs';
import {consultarMoto} from '../lib/buscador.mjs';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { modificar } from '../lib/catalogo.mjs';
const db = 'raymundo/tienda.json';
const access='private';
const huella=token=>createHash('sha256').update(token).digest('hex');
const cookie='__Host-raymundo';
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const op=req.query.op;
  const responder=(obj,status=200)=>res.status(status).json(obj);
  const error=(error,status=400)=>responder({error},status);
  try {
    const lectura=req.method==='GET';
    if(lectura && op==='imagen'){
      const {folder,image}=req.query;
      if(!['motos','tienda','marcas'].includes(folder)||! /^(panel-)?subida-[a-f0-9-]{36}\.jpg$/.test(image))return error('Imagen no encontrada.',404);
      const img=await get('img/'+folder+'/'+image,{access});
      if(!img)return error('Imagen no encontrada.',404);
      res.setHeader('Content-Type','image/jpeg');
      res.setHeader('Cache-Control','public, max-age=31536000, immutable');
      return res.end(Buffer.from(await new Response(img.stream).arrayBuffer()));
    }
    if(lectura&&op!=='datos')return error('No encontrado.',404);
    if(!lectura && (req.method!=='POST'||req.headers.origin!=='https://'+req.headers.host||req.headers['content-type']!=='application/json'))return error('Acceso denegado.',403);
    const resultado=await get(db,{access,useCache:false});
    if(!resultado)return error('Tienda pendiente de configuración.',503);
    const estado=await new Response(resultado.stream).json();
    if(lectura){
      const visibles=estado.marcas.filter(m=>!m.oculto).map(m=>({...m,productos:m.productos.filter(p=>!p.oculto)}));
      res.setHeader('Content-Type','application/javascript; charset=utf-8');
      return res.end('const MARCAS = '+JSON.stringify(visibles,(k,v)=>k==='original'||k==='manual'?undefined:v)+';\nconst BANNERS = '+JSON.stringify(estado.banners.filter(b=>!b.oculto))+';');
    }
    async function guardar(){
      await put(db,JSON.stringify(estado),{access,contentType:'application/json',allowOverwrite:true,ifMatch:resultado.blob.etag.replace(/^W\//, "")});
    }
    const ahora=Date.now();
    const session=huella(req.cookies[cookie]||'');
    const data=req.body;
    const configurado=!!(process.env.WA_VERIFY_TOKEN&&process.env.WA_APP_SECRET&&process.env.WA_ACCESS_TOKEN&&/^\d+$/.test(process.env.WA_PHONE_ID));
    const whatsapp=()=>({configurado,activo:configurado&&estado.whatsappActivo===true});
    const sesiones=estado.sesiones;
    for(const [id,hasta] of Object.entries(sesiones))if(hasta<ahora)delete sesiones[id];
    if(op==='entrar'){
      estado.intentos=estado.intentos.filter(t=>t>ahora-60000);
      if(estado.intentos.length>=8)return error('Espera un minuto para volver a intentar.',429);
      const {salt,hash}=estado.acceso;
      if(typeof data.clave!=='string'||data.clave.length>128||!timingSafeEqual(Buffer.from(hash,'hex'),scryptSync(data.clave.trim(),salt,32))){
        estado.intentos.push(ahora);await guardar();return error('Contraseña incorrecta.');
      }
      const token=randomBytes(32).toString('hex');
      sesiones[huella(token)]=ahora+28800000;
      await guardar();
      res.setHeader('Set-Cookie',cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800');
    }else if(!sesiones[session])return error('Inicia sesión.',401);
    else if(op==='wa-prueba'){
      if(typeof data.texto!=='string'||!data.texto.trim()||data.texto.length>800)return error('Escribe una consulta breve.');
      return responder(responderMoto(data.texto,estado.marcas,String(data.modelo||'').slice(0,100)));
    }else if(op==='wa-control'){
      if(typeof data.activo!=='boolean'||(data.activo&&!configurado))return error('Falta conectar WhatsApp Business.');
      estado.whatsappActivo=data.activo;
      await guardar();
      return responder({whatsapp:whatsapp()});
    }
    else if(op==='buscar-moto')return responder(await consultarMoto(data));
    else if(op==='salir'||op==='clave'){
      if(op==='clave'){
        const clave=typeof data.clave==='string'?data.clave.trim():'';
        if(clave.length<12||clave.length>128)return error('Usa de 12 a 128 caracteres.');
        const salt=randomBytes(16).toString('hex');
        estado.acceso={salt,hash:scryptSync(clave,salt,32).toString('hex')};
        estado.sesiones={};
      }
      delete sesiones[session];
      await guardar();
      res.setHeader('Set-Cookie',cookie+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0');
      return responder({});
    }else if(op==='guardar'){
      const {archivos,...actualizado}=modificar(estado,data);
      await Promise.all(archivos.map(([ruta,bytes])=>put(ruta.replace(/^.*folder=/,'img/').replace('&image=','/'),bytes,{access,contentType:'image/jpeg'})));
      Object.assign(estado,actualizado);
      await guardar();
    }else if(op!=='catalogo')return error('No encontrado.',404);
    const {marcas,banners,version}=estado;
    return responder({marcas,banners,version,whatsapp:whatsapp()});
  }catch(e){
    if(e instanceof BlobPreconditionFailedError)return error('Hubo otro cambio. Recarga la página.',409);
    if([400,409].includes(e.status))return error(e.message,e.status);
    console.error('Error de tienda',e.name,e.code);
    return error('No se pudo completar la operación.',500);
  }
}
