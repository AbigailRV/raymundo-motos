import test from 'node:test';
import assert from 'node:assert/strict';
import {responderMoto} from '../lib/asistente.mjs';
const p={nombre:'X6',id:'x6',tipo:'electrica',precio:3999,colores:[{nombre:'Rojo'}],specs:[['Autonomía','60 km']]};
const marcas=[{nombre:'GreenLine',id:'greenline',productos:[p,{...p,nombre:'Secreto',oculto:true}]},{nombre:'Oculta',oculto:true,productos:[p]}];
test('modelo, colores y seguimiento',()=>{
  const r=responderMoto('Cuánto cuesta la Greenline X6?',marcas);
  assert.match(r.texto,/3,999/);
  assert.match(r.texto,/Rojo/);
  assert.match(responderMoto('¿Y su autonomía?',marcas,r.modelo).texto,/60 km/);
});
test('visibilidad y presupuesto',()=>{
  assert.doesNotMatch(responderMoto('eléctricas hasta S/ 4,500',marcas).texto,/Secreto|Oculta/);
  assert.doesNotMatch(responderMoto('tengo 3000 soles',marcas).texto,/X6/);
  assert.match(responderMoto('X6S',marcas).texto,/No encontré/);
});
test('atención y pausa',()=>{
  assert.match(responderMoto('¿Dónde están y a qué hora abren?',marcas).texto,/389[\s\S]*10 p/);
  assert.ok(responderMoto('asesor',marcas).pausa);
  assert.ok(responderMoto('Hice el pedido N.° 12345 en la web',marcas).pausa);
});
