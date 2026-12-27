import test from 'node:test';
import assert from 'node:assert/strict';
import {tablaDavest,leerTabla} from '../lib/ficha-davest.mjs';

const texto=(x,y,str,width=40)=>({transform:[1,0,0,1,x,y],str,width});
test('reconstruye filas aun cuando el PDF entrega las columnas por separado',()=>{
  const filas=tablaDavest([
    texto(590,520,'Cilindraje'),texto(590,502,'N° de cilindros'),
    texto(590,484,'Motor'),texto(590,466,'Suspensión trasera'),
    texto(706,502,'1'),texto(706,520,'197 CC'),texto(706,484,'4 �empos OHV'),
    texto(706,470,'Monoshock (Amor�guador'),texto(706,460,'único)'),
    texto(40,484,'MOTOR'),texto(604,90,'(*) El rendimiento puede variar')
  ]);
  assert.deepEqual(filas,[['Cilindrada','197 CC'],['N° de cilindros','1'],['Motor','4 tiempos OHV'],['Suspensión trasera','Monoshock (Amortiguador único)']]);
});
test('reúne cifras separadas y conserva los dos modos de manejo',()=>{
  const filas=tablaDavest([
    texto(90,530,'Motor'),texto(291,530,'200',24),texto(315,530,'0 W'),
    texto(90,510,'Batería'),texto(291,510,'72V 20Ah'),
    texto(90,490,'Velocidad Máxima'),texto(291,490,'50 km/h (eco)'),texto(291,478,'75 km/h (power)'),
    texto(90,466,'Autonomía'),texto(291,466,'60 km')
  ]);
  assert.equal(filas[0][1],'2000 W');
  assert.equal(filas[2][1],'50 km/h (eco) · 75 km/h (power)');
  assert.deepEqual(filas[3],['Autonomía','60 km']);
});
test('ignora respuestas sin PDF y textos sin tabla técnica',async()=>{
  assert.deepEqual(await leerTabla(Buffer.from('<html>Sin acceso</html>')),[]);
  assert.deepEqual(tablaDavest([texto(0,20,'Motor'),texto(100,20,'Oferta')]),[]);
});
