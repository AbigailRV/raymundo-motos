import test from 'node:test';
import assert from 'node:assert/strict';

const davest='https://motosdavest.com';
const foto=davest+'/wp-content/uploads/2025/09/X7.png';
const otras=['https://somosmoto.pe/hero/motos/hunk-125r/123','https://ovejanegramotors.pe/greenline/motos/vmp-s6-pro/'];
function simular(t,disponible){
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===foto)return new Response('foto',{headers:{'content-type':'image/png'}});
    if(url===davest+'/product/x7/')return new Response(`
      <div class="product type-product product_cat-electricas-davest">
      <div class="woocommerce-product-gallery__image"><img src="${foto}"></div>
      <h1 class="product_title entry-title">6. X7</h1>
      <div class="progression-studios-short-description">
      <p>Precio Regular: S/3,840.00 soles</p><p>Disponible en color: ROJO &#8211; NEGRO</p>
      <p>Motor de <strong>1000W</strong> y batería de 72V 20Ah</p></div></div>`);
    if(url===davest+'/product/tekken-300/')return new Response(`
      <div class="product type-product product_cat-combustion">
      <h1 class="product_title entry-title">04: TEKKEN 300 4v</h1></div>`);
    if(url.startsWith(davest)&&!disponible)throw Error('Sin conexión');
    const rutas=url.startsWith(davest)?['x7','casco-kid','tekken-300'].map(m=>davest+'/product/'+m+'/'):otras;
    return new Response(rutas.map(r=>'<loc>'+r+'</loc>').join(''));
  });
}
test('Davest ofrece fichas completas y parciales, excluye accesorios y rutas ajenas',async t=>{
  simular(t,true);
  const {consultarMoto}=await import('../lib/buscador.mjs');
  const {opciones}=await consultarMoto({consulta:'Motos Davest'});
  assert.equal(opciones.length,2);
  const consulta='Davest X7';
  const [item]=(await consultarMoto({consulta})).opciones;
  const ficha=await consultarMoto({consulta,url:item.url});
  assert.equal(ficha.nombre,'X7');
  assert.equal(ficha.tipo,'electrica');
  assert.equal(ficha.color,'ROJO');
  assert.equal(ficha.precio,'S/3,840.00');
  assert.match(ficha.foto,/^data:image\/png/);
  assert.deepEqual(ficha.specs,[['Motor','1000W'],['Batería','72V 20Ah']]);
  await assert.rejects(consultarMoto({consulta,url:davest+'/product/casco-kid/'}),/Busca el modelo/);
  const parcial=await consultarMoto({consulta:'Davest Tekken 300 4v',url:davest+'/product/tekken-300/'});
  assert.equal(parcial.tipo,'combustion');
  assert.deepEqual(parcial.specs,[]);
});
test('las otras fuentes siguen funcionando si falla Davest',async t=>{
  simular(t,false);
  const {consultarMoto}=await import('../lib/buscador.mjs?sinDavest');
  for(const [i,consulta] of ['Hero Hunk 125R','Greenline S6 Pro'].entries()){
    const r=await consultarMoto({consulta});
    assert.ok(r.parcial);
    assert.equal(r.opciones[0].url,otras[i]);
  }
});
