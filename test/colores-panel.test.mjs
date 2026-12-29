import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../public/panel.js',import.meta.url),'utf8');
function panel(contexto={}){
  vm.runInNewContext(script.slice(script.indexOf('function pintarMoto'),script.indexOf('function variante(')),contexto);
  return contexto;
}

test('conserva las fotos propias y simula solo las ausentes o repetidas de la principal',()=>{
  const {ordenarFotosFicha}=panel();
  const entrada=[{foto:'calle'},{foto:'estudio'},{foto:'estudio'},{},{foto:'otro estudio'}];
  const filas=ordenarFotosFicha(entrada);
  assert.equal(filas[0].foto,'calle');
  assert.deepEqual(filas.slice(1).map(c=>c.compartida),[false,false,true,false]);
  assert.deepEqual(ordenarFotosFicha([],[]),[]);
  assert.equal(ordenarFotosFicha([{foto:'a'},{foto:'a'}])[1].compartida,true);
});

test('reemplazar la principal vuelve a generar incluso los colores importados manualmente',()=>{
  const radio={checked:false};
  const base={fuente:{hasAttribute:()=>true},querySelector:()=>radio};
  let cantidad=0;
  const filas=[true,false].map(checked=>{
    const caja={checked};
    return {querySelector:()=>caja,generar(origen){assert.equal(origen,base);assert.equal(caja.checked,false);cantidad++}};
  });
  panel({el:()=>({children:[base,...filas]})}).compartirPrincipal();
  assert.equal(radio.checked,true);
  assert.equal(cantidad,2);
  assert.ok(filas.every(f=>f.compartida&&f.automatica));
});

test('pinta la carrocería oscura y conserva el fondo blanco aunque haya una franja roja',()=>{
  const data=new Uint8ClampedArray(100*100*4).fill(255);
  for(let y=20;y<70;y++)for(let x=10;x<90;x++)data.set(y===30?[240,10,10,255]:[42,42,42,255],4*(100*y+x));
  const ctx={fillRect(){},drawImage(){},getImageData:()=>({data}),putImageData(){}};
  const {pintarMoto}=panel({document:{createElement:()=>({getContext:()=>ctx,toDataURL(){}})}});
  pintarMoto({naturalWidth:100,naturalHeight:100},'#1455ba');
  assert.ok(data[5050*4+2]>data[5050*4]+60);
  assert.deepEqual([...data.slice(0,4)],[255,255,255,255]);
});

test('un recorte sin objeto permite reintentar y libera el worker',async()=>{
  let terminado=false;
  class Worker {
    postMessage(){this.onmessage({data:new Float32Array(320*320)})}
    terminate(){terminado=true}
  }
  const ctx={drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(320*320*4)})};
  const {recortarFondo}=panel({Worker,setTimeout,clearTimeout,document:{createElement:()=>({getContext:()=>ctx})}});
  await assert.rejects(recortarFondo({decode(){}}),/Recorte dudoso/);
  assert.equal(terminado,true);
});
