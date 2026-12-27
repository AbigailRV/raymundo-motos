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
