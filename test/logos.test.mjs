import test from 'node:test';
import assert from 'node:assert/strict';
import {buscarLogos} from '../lib/logos.mjs';

test('reconoce marcas locales sin conexión y con variantes de escritura',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw Error()});
  for(const [nombre,id] of [['Motos Davest Perú','davest'],['Green Line','greenline'],['B-52','b52'],['Ronco Motors','ronco']]){
    const {logos}=await buscarLogos(nombre);
    assert.equal(logos[0].imagen,'/img/marcas/'+id+'.webp');
  }
  await assert.rejects(buscarLogos('---'),/Escribe/);
  await assert.rejects(buscarLogos('Desconocida'),/consultar/);
});

test('CF Moto conserva Moto y coincide con CFMOTO en el directorio',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    if(url==='https://somosmoto.pe/')return new Response('<img alt="Motos CFMOTO" data-src="/images/makes/logos/cf.png">');
    if(url.href==='https://somosmoto.pe/images/makes/logos/cf.png')return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
    throw Error();
  });
  const {logos}=await buscarLogos('CF Moto');
  assert.match(logos[0].imagen,/^data:image\/png/);
});

test('combina resultados, descarta duplicados, fotos de autos y URLs externas',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    if(!url.hostname||url.hostname==='es.wikipedia.org')throw Error();
    const pages=['Honda Logo rear.jpg','Honda Motors logo.svg','Honda Finance logo.png','Honda logo.svg'].map((title,i)=>({
      title:'File:'+title,imageinfo:[{thumburl:'https://upload.wikimedia.org/'+i,descriptionurl:i===3?'https://example.com/':'https://commons.wikimedia.org/wiki/'+i}]
    }));
    return Response.json({query:{pages}});
  });
  const {logos}=await buscarLogos('Honda');
  assert.deepEqual(logos.map(l=>l.titulo),['HONDA · Tienda','Honda Motors logo']);
});
