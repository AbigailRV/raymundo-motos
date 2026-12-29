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

test('el logo oficial precede a la tienda y se descartan dominios ajenos',async t=>{
  const solicitudes=[];
  t.mock.method(globalThis,'fetch',async url=>{
    solicitudes.push(String(url));
    if(url.href==='https://motos.honda.com.pe/')return new Response('<img src="https://ajena.test/honda-logo.png"><img alt="Logo" src="https://cdn-motos-honda.b-cdn.net/honda.png">');
    if(url.hostname==='cdn-motos-honda.b-cdn.net')return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="40"><rect width="100" height="30" fill="red"/></svg>',{headers:{'Content-Type':'image/svg+xml'}});
    throw Error();
  });
  const {logos}=await buscarLogos('Honda');
  assert.deepEqual(logos.map(l=>l.fuente),['https://motos.honda.com.pe/','/img/marcas/honda.webp']);
  assert.match(logos[0].imagen,/^data:image\/png/);
  assert.ok(!solicitudes.some(s=>s.includes('ajena.test')));
});

test('una web indicada no puede apuntar a una IP local y se conservan alternativas',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw Error()});
  const {logos}=await buscarLogos('Davest','https://127.0.0.1');
  assert.deepEqual(logos.map(l=>l.fuente),['/img/marcas/davest.webp']);
});

test('descubre la web de una marca nueva y descarta homónimos y enlaces obsoletos',async()=>{
  const {descubrirWeb}=await import('../lib/logo-oficial.mjs');
  const consultar=async url=>{
    assert.equal(url.hostname,'www.wikidata.org');
    if(url.searchParams.get('action')==='wbsearchentities')return Response.json({search:[
      {id:'Q1',label:'Ejemplo',description:'football team'},
      {id:'Q2',label:'Ejemplo Racing',description:'motorcycle manufacturer'},
      {id:'Q3',label:'Ejemplo',description:'Italian motorcycle manufacturer'}
    ]});
    assert.equal(url.searchParams.get('entity'),'Q3');
    return Response.json({claims:{P856:[
      {rank:'deprecated',mainsnak:{datavalue:{value:'https://antigua.example'}}},
      {mainsnak:{datavalue:{value:'http://ejemplo.example'}}}
    ]}});
  };
  assert.equal(await descubrirWeb('ejemplo',undefined,consultar),'https://ejemplo.example/');
});
