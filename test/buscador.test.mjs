import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';

const davest='https://motosdavest.com';
const foto=davest+'/wp-content/uploads/2025/09/X7.png';
const otras=['https://somosmoto.pe/hero/motos/hunk-125r/123','https://ovejanegramotors.pe/greenline/motos/vmp-s6-pro/'];
function simular(t,disponible){
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===foto)return new Response(await sharp({create:{width:24,height:24,channels:3,background:'red'}}).png().toBuffer(),{headers:{'content-type':'image/png'}});
    if(url===davest+'/product/x7/')return new Response(`
      <div class="product type-product product_cat-electricas-davest">
      <div data-thumb="${foto}" class="woocommerce-product-gallery__image"><a href="#"><img width="24" src="${foto}"></a></div>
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
  assert.deepEqual(ficha.colores.map(c=>c.nombre),['ROJO','NEGRO']);
  assert.equal(ficha.precio,'S/3,840.00');
  assert.match(ficha.colores[0].foto,/^data:image\/jpeg/);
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

import {coloresDavest,coloresSomos,coloresOveja} from '../lib/colores.mjs';
test('Davest respeta colores compuestos, tachados y fichas agotadas',()=>{
  const html=s=>'<div class="progression-studios-short-description"><p>Disponible en colores: '+s+'</p></div>';
  assert.deepEqual(coloresDavest(html('<del>Rojo</del> &#8211; Blanco con naranja y Negro brillo')),['Blanco con naranja','Negro brillo']);
  assert.deepEqual(coloresDavest(html('<del>Verde</del>, <del>Negro</del> y <del>Rojo</del>')),[]);
});
test('Somos Moto asocia la imagen por archivo y excluye rutas ajenas',()=>{
  const boton=(color,ruta)=>'<button class="myColorBox has-photo" title="'+color+'" data-color-path="'+ruta+'"></button>';
  const variantes=coloresSomos('<img src="/images/models/colors/azul.png">'+boton('Rojo','https://otro.test/x.png')+boton('Azul/Gris','/images/models/protected/colors/azul.png'));
  assert.equal(variantes[0].imagen,undefined);
  assert.equal(variantes[1].imagen,'https://somosmoto.pe/images/models/colors/azul.png');
});
test('Oveja Negra vincula el índice de la muestra sin importar las fotos de detalle',()=>{
  const img=n=>'<img src="https://media.ovejanegra.group/productos/moto/'+n+'.webp" alt="Moto — vista">';
  const lista=coloresOveja(img(0)+img(1)+'<li style="--c: #112233" data-img="1"><label class="mx-swatch" title="Azul"></label>');
  assert.equal(lista.length,1);
  assert.equal(lista[0].hex,'#112233');
  assert.match(lista[0].imagen,/1\.webp$/);
});
