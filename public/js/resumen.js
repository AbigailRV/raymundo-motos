// Clasificación local por vecinos próximos con trigramas de las fichas de la tienda.
function extraerFicha(texto, catalogo) {
  const limpio=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const vector=s=>{
    const rasgos=new Set();
    for(const palabra of limpio(s).match(/[a-z]{3,}/g)||[]){
      if(['con','del','por','una','para','las','los','que'].includes(palabra))continue;
      const token=' '+palabra+' ';
      for(let i=2;i<token.length;i++)rasgos.add(token.slice(i-2,i+1));
    }
    return rasgos;
  };
  const ejemplos=[],nombres=new Map(),salida=new Map(),pendientes=[];
  for(const marca of catalogo)for(const p of marca.productos)for(const [k,v] of p.specs||[]){
    if(/^(marca|modelo|precio)$/i.test(k))continue;
    nombres.set(limpio(k),k);
    const rasgos=vector(v);
    if(rasgos.size>=4)ejemplos.push([k,rasgos]);
  }
  function clasificar(s){
    const x=vector(s);
    if(x.size<4)return;
    const vecinos=[];
    for(const [k,y] of ejemplos){
      let comunes=0;
      for(const r of y)if(x.has(r))comunes++;
      const similitud=2*comunes/(x.size+y.size);
      if(similitud>=.63)vecinos.push([k,similitud]);
    }
    const votos=new Map();
    for(const [k,p] of vecinos.sort((a,b)=>b[1]-a[1]).slice(0,5))votos.set(k,(votos.get(k)||0)+p**4);
    return [...votos].sort((a,b)=>b[1]-a[1])[0]?.[0];
  }
  function agregar(k,v){
    v=v.trim().replace(/[,;.]+$/,'').trim();
    if(!v||!k)return;
    const id=limpio(k);
    if(k.length>120||v.length>600){pendientes.push(v);return}
    if(!salida.has(id))salida.set(id,[k,v]);
    else if(id==='motor'&&!limpio(salida.get(id)[1]).includes(limpio(v))&&salida.get(id)[1].length+v.length<598)salida.get(id)[1]+=', '+v;
    else if(limpio(salida.get(id)[1])!==limpio(v))pendientes.push(k+' · '+v);
  }
  const campos=[
    [/^potencia nominal/,'Potencia nominal'],[/^potencia maxima/,'Potencia máxima'],
    [/^peso en seco/,'Peso en seco'],[/^carga (?:maxima|util)/,'Carga máxima'],
    [/^tiempo de carga/,'Tiempo de carga'],[/^velocidad maxima/,'Velocidad máxima'],
    [/^freno[s]? delantero[s]?/,'Freno delantero'],[/^freno[s]? (?:trasero|posterior)[s]?/,'Freno trasero'],
    [/^suspension delantera/,'Suspensión delantera'],[/^suspension (?:trasera|posterior)/,'Suspensión trasera'],
    [/^llanta delantera/,'Llanta delantera'],[/^llanta (?:trasera|posterior)/,'Llanta trasera'],
    [/^bateria/,'Batería'],[/^autonomia/,'Autonomía'],[/^cilindrada/,'Cilindrada'],
    [/^transmision/,'Transmisión'],[/^arranque/,'Arranque'],[/^frenos?/,'Frenos'],
    [/^suspension/,'Suspensión'],[/^llantas?/,'Llantas'],[/^motor/,'Motor'],[/^torque/,'Torque'],
    [/^potencia/,'Potencia'],[/^peso/,'Peso'],[/^tanque/,'Capacidad de tanque'],
    [/^dimensiones/,'Dimensiones'],[/^refrigeracion/,'Refrigeración'],[/^tablero/,'Tablero']
  ];
  const medidas=[
    ['Batería',/\d+(?:[.,]\d+)?\s*v(?:oltios)?\s*(?:[\/x-]|de|y)?\s*\d+(?:[.,]\d+)?\s*a\s*h\b/i],
    ['Cilindrada',/\d+(?:[.,]\d+)?\s*(?:cc|cm³|cm3)/i],
    ['Velocidad máxima',/\d+\s*(?:km\s*\/\s*h(?:ora)?|kmh|kph|km por hora)\b/i],
    ['Autonomía',/\d+(?:\s*[-–a]\s*\d+)?\s*(?:km|kilómetros)\b/i],
    ['Potencia',/\d+(?:[.,]\d+)?\s*(?:k?w|watts?|hp|cv)(?:\s*(?:a|\/)\s*\d+\s*rpm)?\b/i],
    ['Torque',/\d+(?:[.,]\d+)?\s*n[.· ]?m\b/i],
    ['Tiempo de carga',/\d+(?:\s*[-–a]\s*\d+)?\s*(?:h|horas?)\b/i],
    ['Transmisión',/\d+\s*(?:velocidades|marchas)\b/i],
    ['Capacidad de tanque',/\d+(?:[.,]\d+)?\s*(?:l|lt|litros?|galones)\b/i],
    ['Peso',/\d+(?:[.,]\d+)?\s*(?:kg|kilos?)\b/i],
    ['Batería',/\d+(?:[.,]\d+)?\s*(?:v|ah|kwh)\b/i]
  ];
  const separador=/\s+(?:y\s+|con\s+)?(?=(?:motor|cilindrada|potencia|bater[ií]a|autonom[ií]a|velocidad m[aá]xima|tiempo de carga|frenos?|arranque|transmisi[oó]n|suspensi[oó]n|carga m[aá]xima|peso|tanque|torque|llantas?|tablero|refrigeraci[oó]n)\b)/i;
  for(const linea of texto.split(/[\n;•|]+/)){
    const tabla=linea.trim().match(/^([^:\t]{1,80})[:\t]+\s*(.+)$/);
    if(tabla&&!/[,;]\s*\D+?:/.test(tabla[2])&&!separador.test(tabla[2])&&!/,\s+[a-z]/i.test(tabla[2])){
      const k=tabla[1].trim();
      if(!/^(marca|modelo|precio)$/i.test(k))agregar(nombres.get(limpio(k))||k,tabla[2]);
      continue;
    }
    for(let parte of linea.replace(/(frenos? delanteros?[^,;]*?) y (traseros?|posterior)\b/gi,'$1, freno $2').split(/,(?!\d)|\.(?=\s|$)/).flatMap(s=>s.split(separador))){
      parte=parte.trim().replace(/^[-*\s]+|\s+(?:y|con|de|una?)$/gi,'').trim();
      if(!parte)continue;
      if(/^(?:moto(?:cicleta)?|scooter|trimoto) (?:electrica?|a gasolina)$/i.test(limpio(parte))){
        agregar('Tipo de vehículo',parte);continue;
      }
      if(/^(?:marca|modelo|precio)\s*:/i.test(parte))continue;
      const campo=campos.find(([re])=>re.test(limpio(parte)));
      const etiqueta=campo?.[0].exec(limpio(parte))[0];
      let resto=parte.slice(etiqueta?.length||0).replace(/^[\s:=–-]*(?:de\s+)?/i,'');
      const encontrados=[];
      for(const [k,re] of medidas){
        const m=resto.match(re);
        if(!m)continue;
        let clave=k;
        if(k==='Peso'&&/carga|soporta|capacidad/i.test(parte))clave='Carga máxima';
        if(k==='Potencia'&&/motor/i.test(parte)&&/w/i.test(m[0]))clave='Potencia';
        encontrados.push([clave,m[0]]);
        resto=resto.replace(m[0],' ');
      }
      if(campo&&(!encontrados.length||encontrados.length===1&&(
        campo[1]===encontrados[0][0]||/^(Potencia|Peso|Batería|Transmisión)/.test(campo[1])))){
        agregar(campo[1],parte.slice(etiqueta.length).replace(/^[\s:=–-]*(?:de\s+)?/i,''));
        continue;
      }
      for(const par of encontrados)agregar(...par);
      resto=resto.replace(/\s+/g,' ').trim().replace(/\s+(de|y|con|a)$/i,'');
      if(campo&&resto.length>2)agregar(campo[1],resto);
      else if(!encontrados.length){
        const sugerida=clasificar(parte);
        if(sugerida)agregar(sugerida,parte);
        else pendientes.push(parte);
      }
    }
  }
  return {filas:[...salida.values()],pendientes};
}
