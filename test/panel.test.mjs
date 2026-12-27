import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {randomBytes,scryptSync} from 'node:crypto';

// El controlador usa un almacén privado simulado, sin red ni credenciales reales.
const mocks=registerHooks({
  resolve(id,ctx,next){
    return id==='@vercel/blob'?{shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(`
      export class BlobPreconditionFailedError extends Error {}
      export const get=(...args)=>globalThis.almacenPanel.get(...args);
      export const put=(...args)=>globalThis.almacenPanel.put(...args);
    `)}:next(id,ctx);
  }
});
const {default:handler}=await import('../api/tienda.js');
const {BlobPreconditionFailedError}=await import('@vercel/blob');
mocks.deregister();
const clave=()=>randomBytes(16).toString('hex');
export function simular(){
  const inicial=clave(),salt=clave();
  let estado={marcas:[],banners:[],version:1,intentos:[],sesiones:{},acceso:{salt,hash:scryptSync(inicial,salt,32).toString('hex')}};
  let revision=1;
  globalThis.almacenPanel={
    get:async()=>({stream:JSON.stringify(estado),blob:{etag:String(revision)}}),
    put:async(_,json,opts)=>{
      if(opts.ifMatch!==String(revision))throw new BlobPreconditionFailedError();
      estado=JSON.parse(json);revision++;
    }
  };
  async function enviar(op,body={},cookie=''){
    const req={method:'POST',query:{op},headers:{host:'tienda.test',origin:'https://tienda.test','content-type':'application/json'},cookies:{'__Host-raymundo':cookie},body};
    const res={setHeader(k,v){if(k==='Set-Cookie')this.cookie=v.split(';')[0].split('=')[1]},status(n){this.code=n;return this},json(data){this.data=data}};
    await handler(req,res);
    return res;
  }
  return {enviar,inicial,estado:()=>estado};
}
test('cambiar desde el panel persiste, cierra todas las sesiones y permite volver a entrar',async()=>{
  const {enviar,inicial,estado}=simular();
  const a=await enviar('entrar',{clave:inicial}),b=await enviar('entrar',{clave:inicial});
  const nueva=clave();
  assert.equal((await enviar('clave',{clave:nueva})).code,401);
  assert.equal((await enviar('clave',{clave:'corta'},a.cookie)).code,400);
  await enviar('entrar',{clave:'error de escritura'});
  const r=await enviar('clave',{clave:nueva},a.cookie);
  assert.equal(r.data.actualizada,true);
  assert.equal(r.cookie,'');
  assert.deepEqual(estado().intentos,[]);
  assert.equal(JSON.stringify(estado()).includes(nueva),false);
  for(const sesion of [a,b])assert.equal((await enviar('catalogo',{},sesion.cookie)).code,401);
  assert.equal((await enviar('entrar',{clave:inicial})).code,400);
  const login=await enviar('entrar',{clave:nueva});
  assert.equal(login.code,200);
  const otra=clave();
  assert.equal((await enviar('clave',{clave:otra},login.cookie)).code,200);
  assert.equal((await enviar('entrar',{clave:otra})).code,200);
});
test('un guardado simultáneo no revierte el catálogo ni reutiliza sesiones cerradas',async()=>{
  const {enviar,inicial,estado}=simular();
  const {cookie}=await enviar('entrar',{clave:inicial});
  const original=globalThis.almacenPanel.put;
  globalThis.almacenPanel.put=async(...args)=>{
    globalThis.almacenPanel.put=original;
    estado().version=2;
    throw new BlobPreconditionFailedError();
  };
  const nueva=clave();
  assert.equal((await enviar('clave',{clave:nueva},cookie)).code,200);
  assert.equal(estado().version,2);
  assert.equal((await enviar('entrar',{clave:nueva})).code,200);
});
