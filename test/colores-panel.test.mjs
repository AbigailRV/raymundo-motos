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

test('restaura fotos y orden tras cambiar de original y volver a guardar',async()=>{
  const {modificar}=await import('../lib/catalogo.mjs');
  const estado={version:'1',banners:[],marcas:[{id:'davest',productos:[]}]};
  const jpg=n=>'data:image/jpeg;base64,'+Buffer.from([255,216,255,n]).toString('base64');
  const datos={marca:'davest',nombre:'E-CARGO 3',tipo:'electrica',precio:7470,specs:[]};
  const guardado=modificar(estado,{...datos,version:'1',colores:[
    {nombre:'Rojo',hex:'#ff0000',manual:true,img:jpg(1),respaldo:{orden:1,img:true}},
    {nombre:'Negro',hex:'#111111',automatica:true,img:jpg(2),respaldo:{orden:0,img:jpg(3)}}
  ]});
  const p=guardado.marcas[0].productos[0];
  assert.equal(guardado.archivos.length,3);
  assert.equal(p.colores[0].respaldo.img,p.colores[0].img);
  const colores=p.colores.slice().sort((a,b)=>a.respaldo.orden-b.respaldo.orden)
    .map(c=>({nombre:c.nombre,hex:c.hex,img:c.respaldo.img,manual:true}));
  const salida=modificar(guardado,{...datos,id:p.id,version:guardado.version,colores});
  assert.equal(salida.archivos.length,0);
  const restauradas=salida.marcas[0].productos[0].colores;
  assert.equal(restauradas[0].nombre,'Negro');
  assert.equal(restauradas[0].img,p.colores[1].respaldo.img);
  assert.ok(restauradas.every(c=>!c.respaldo&&!c.automatica));
});
