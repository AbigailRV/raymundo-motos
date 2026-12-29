import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modificar} from '../lib/catalogo.mjs';

const inicial={marcas:[{id:'a',productos:[]}],banners:[],version:'1'};
const datos={marca:'a',nombre:'Demo',precio:2400,tipo:'electrica',colores:[{nombre:'Rojo',hex:'#ff0000',img:'data:image/jpeg;base64,/9j/AA=='}],specs:[]};
const etiqueta={texto:'Promoción',color:'#ffcd18'};
function guardar(estado,data){
  return modificar(estado,{version:estado.version,marca:'a',...data});
}
test('crea, conserva, personaliza y quita la etiqueta sin volver a subir fotos',()=>{
  let estado=guardar(inicial,{...datos,etiqueta});
  const producto=estado.marcas[0].productos[0];
  const id=producto.id;
  assert.deepEqual(producto.etiqueta,etiqueta);
  estado=guardar(estado,{id,accion:'precio',precio:2500});
  assert.deepEqual(estado.marcas[0].productos[0].etiqueta,etiqueta);
  const nueva={texto:'Edición especial',color:'#04abcd'};
  estado=guardar(estado,{id,accion:'etiqueta',etiqueta:nueva});
  assert.deepEqual(estado.marcas[0].productos[0].etiqueta,nueva);
  assert.equal(estado.archivos.length,0);
  estado=guardar(estado,{id,accion:'etiqueta',etiqueta:null});
  const esperado={...producto,precio:2500};
  delete esperado.etiqueta;
  assert.deepEqual(estado.marcas[0].productos[0],esperado);
});
test('productos sin etiqueta y rechazo de etiquetas inválidas',()=>{
  assert.ok(!guardar(inicial,datos).marcas[0].productos[0].etiqueta);
  for(const valor of [{...etiqueta,texto:' '},{...etiqueta,texto:'a'.repeat(29)},{...etiqueta,color:'#fff;display:none'}]){
    assert.throws(()=>guardar(inicial,{...datos,etiqueta:valor}),{status:400});
  }
});
test('la oferta es el precio vigente y al quitar la etiqueta vuelve el anterior',()=>{
  let estado=guardar(inicial,datos);
  const id=estado.marcas[0].productos[0].id;
  estado=guardar(estado,{id,accion:'etiqueta',etiqueta,precioAnterior:2400,precio:1800});
  const promo=estado.marcas[0].productos[0];
  assert.equal(promo.precio,1800);
  assert.equal(promo.precioAnterior,2400);
  assert.throws(()=>guardar(estado,{id,accion:'precio',precio:2500}),{status:400});
  estado=guardar(estado,{id,accion:'etiqueta',etiqueta:null});
  const normal=estado.marcas[0].productos[0];
  assert.equal(normal.precio,2400);
  assert.equal(normal.precioAnterior,undefined);
  assert.equal(normal.etiqueta,undefined);
});
test('permite crear y editar promociones y rechaza descuentos inválidos',()=>{
  const estado=guardar(inicial,{...datos,etiqueta,precioAnterior:3000});
  const producto=estado.marcas[0].productos[0];
  assert.equal(producto.precioAnterior,3000);
  const editar=guardar(estado,{...producto,precio:2000,precioAnterior:2500});
  assert.equal(editar.marcas[0].productos[0].precio,2000);
  assert.equal(editar.marcas[0].productos[0].precioAnterior,2500);
  for(const precioAnterior of [0,2300,2400,3000.5,10000000,'3000']){
    assert.throws(()=>guardar(inicial,{...datos,etiqueta,precioAnterior}),{status:400});
  }
  assert.throws(()=>guardar(inicial,{...datos,precioAnterior:3000}),{status:400});
});

test('el carrito usa la oferta actual aunque se añadiera antes de la promoción',async()=>{
  const {readFileSync}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const carrito=[{marca:'a',id:'ejemplo',precio:1500,color:{hex:'#ff0000'},cantidad:2}];
  const contexto={MARCAS:[{id:'a',productos:[{...datos,id:'ejemplo',precio:1200,precioAnterior:1500,etiqueta}]}],
    localStorage:{getItem:()=>JSON.stringify(carrito)},document:{addEventListener(){}}};
  runInNewContext(readFileSync('public/js/etiqueta.js','utf8'),contexto);
  runInNewContext(readFileSync('public/js/sitio.js','utf8').split('function actualizarContador')[0],contexto);
  assert.equal(contexto.totalCarrito(contexto.leerCarrito()),2400);
  assert.equal(contexto.porcentajeOferta(1500,1200),'20%');
  assert.equal(contexto.porcentajeOferta(3000,2500),'16.7%');
});

test('conserva la fuente y el color del texto y permite volver al contraste automático',()=>{
  const estilo={...etiqueta,fuente:'deportiva',colorTexto:'#152945'};
  const estado=guardar(inicial,{...datos,etiqueta:estilo});
  const producto=estado.marcas[0].productos[0];
  assert.deepEqual(producto.etiqueta,estilo);
  const cambio={id:producto.id,accion:'etiqueta',etiqueta:{...etiqueta,fuente:'mono'}};
  const actualizado=guardar(estado,cambio);
  assert.deepEqual(actualizado.marcas[0].productos[0].etiqueta,cambio.etiqueta);
  for(const valor of [{fuente:'cualquiera'},{colorTexto:'#000;display:none'}]){
    assert.throws(()=>guardar(estado,{...cambio,etiqueta:{...etiqueta,...valor}}),{status:400});
  }
});
