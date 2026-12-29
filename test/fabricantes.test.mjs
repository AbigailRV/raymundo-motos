import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {consultarMoto} from '../lib/buscador.mjs';
import {extraerOficial} from '../lib/fabricantes.mjs';

test('prioriza Honda, conserva otros catálogos e importa solo las fotos de la marca',async t=>{
  const foto=await sharp({create:{width:64,height:40,channels:3,background:'red'}}).webp().toBuffer();
  const url='https://motos.honda.com.pe/producto/wave-110s';
  const solicitudes=[];
  t.mock.method(globalThis,'fetch',async u=>{
    solicitudes.push(u);
    if(u.endsWith('product-sitemap.xml'))return new Response('<urlset><url><loc>'+url+'</loc></url></urlset>');
    if(u===url)return new Response(`<button data-image="/rojo.webp"></button><p>Roja</p>
      <button data-image="https://otra.example/negra.webp"></button><p>Negra</p>
      <ul><li>Cilindrada: <b>109 cc</b></li></ul>`);
    if(u.endsWith('/rojo.webp'))return new Response(foto);
    return new Response('<loc>https://somosmoto.pe/honda/motos/wave-110s/01</loc>');
  });
  for(const consulta of ['Honda Wave 110S','Wave 110S']){
    const {opciones}=await consultarMoto({consulta});
    assert.equal(opciones[0].url,url);
    assert.equal(opciones[0].oficial,true);
    assert.equal(opciones[1].fuente,'Somos Moto');
    assert.ok(!('perfil' in opciones[0]));
  }
  const ficha=await consultarMoto({consulta:'Honda Wave 110S',url});
  assert.deepEqual(ficha.specs,[['Cilindrada','109 cc']]);
  assert.deepEqual(ficha.colores.map(c=>c.nombre),['Rojo','Negro']);
  assert.match(ficha.colores[0].foto,/^data:image\/jpeg/);
  assert.equal(ficha.colores[1].foto,undefined);
  await assert.rejects(consultarMoto({consulta:'Honda Wave 110S',url:'https://otra.example/'}),/Busca el modelo/);
  assert.ok(!solicitudes.some(s=>s.includes('otra.example')));
});

test('una marca nueva con ficha Product publica variantes y características',()=>{
  const producto={'@type':'Product',name:'Ejemplo 150',additionalProperty:[{name:'Motor',value:'4T'}],
    hasVariant:[{color:'Azul',image:'/azul.jpg'},{color:'Gris',image:'/gris.jpg'}]};
  const r=extraerOficial('<script type="application/ld+json">'+JSON.stringify(producto)+'</script>',
    {marca:'ejemplo',modelo:'150',url:'https://marca.example/150',perfil:{hosts:['marca.example']}});
  assert.equal(r.nombre,'Ejemplo 150');
  assert.deepEqual(r.specs,[['Motor','4T']]);
  assert.deepEqual(r.colores.map(c=>c.imagen),['https://marca.example/azul.jpg','https://marca.example/gris.jpg']);
});
