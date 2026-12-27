// Los PDF de Davest alternan columnas completas y fragmentos sueltos por fila.
const etiqueta=/^(?:cilindraje|cilindrada|n[°º] de|n[úu]mero|motor$|embrague|suspensi[óo]n|v[aá]lvulas|enfriamiento|potencia|torque|suministro|sistema|rendimiento|largo|ancho|alto|altura|distancia|caja|peso|neum[aá]ticos*|[íi]ndice|transmisi[óo]n|frenos*|velocidad|di[aá]metro|capacidad|bater[ií]a|tipo de|tiempo de|autonom[ií]a|adicionales|carga|tracci[oó]n|refrigeraci[oó]n|arranque)\b/i;
function limpiar(s){
  return s.trim().replace(/�(?=empos|disco|das|guador|ble|co)/gi,'ti').replace(/\s+/g,' ');
}
export function tablaDavest(items){
  if(items.length>3000)return [];
  const bloques=items.filter(i=>i.str?.trim()).map(i=>({
    x:i.transform[4],y:i.transform[5],fin:i.transform[4]+i.width,s:limpiar(i.str)
  }));
  // Localizar la columna de etiquetas para ignorar los destacados y el pie.
  const candidatos=bloques.filter(b=>etiqueta.test(b.s)&&b.s.length<=65);
  let columna=[];
  for(const b of candidatos){
    const grupo=candidatos.filter(c=>Math.abs(c.x-b.x)<=4);
    if(grupo.length>columna.length)columna=grupo;
  }
  if(columna.length<4)return [];
  columna.sort((a,b)=>b.y-a.y);
  const datos=new Map();
  for(const [i,b] of columna.entries()){
    const inferior=Math.max(b.y-60,(columna[i+1]?.y??b.y-66)+6);
    const valores=bloques.filter(v=>v.x>b.x+65&&v.y<=b.y+6&&v.y>inferior)
      .sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:b.y-a.y);
    if(!valores.length||Math.abs(valores[0].y-b.y)>6)continue;
    let valor='';
    for(const [j,v] of valores.entries()){
      const ant=valores[j-1];
      if(ant&&ant.y-v.y>18)break;
      if(ant&&ant.y-v.y>2)valor+=/\((eco|power)\)$/i.test(ant.s)?' · ':' ';
      else if(ant&&v.x-ant.fin>1)valor+=' ';
      valor+=v.s;
    }
    const k=b.s.replace(/^Cilindraje$/i,'Cilindrada').replace(/\(Km\/gl$/i,'(Km/gl)').replace(/\s*\*\s*/g,' ').trim();
    if(valor.length<=260&&!/[�]/.test(k+valor)&&!/^(-|n\/d)$/i.test(valor))datos.set(k,valor);
  }
  return [...datos];
}
export async function leerTabla(bytes){
  if(bytes.subarray(0,5).toString()!=='%PDF-')return [];
  const {getDocumentProxy}=await import('unpdf');
  const pdf=await getDocumentProxy(new Uint8Array(bytes),{isEvalSupported:false,verbosity:0});
  try{
    const datos=new Map();
    for(let i=1;i<=Math.min(3,pdf.numPages);i++){
      const pagina=await pdf.getPage(i);
      for(const [k,v] of tablaDavest((await pagina.getTextContent()).items))datos.set(k,v);
    }
    return [...datos].slice(0,100);
  }finally{await pdf.cleanup()}
}
