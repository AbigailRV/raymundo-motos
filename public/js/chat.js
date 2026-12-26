import { responderMoto } from './motor-chat.js';

const abrirChat=document.createElement('button');
abrirChat.type='button';
abrirChat.className='rm-consulta';
abrirChat.setAttribute('aria-controls','rm-chat');
abrirChat.setAttribute('aria-expanded','false');
abrirChat.innerHTML=`<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M6 11h2m3 0h2m3 0h2"/></svg> Asistente`;
const chat=document.createElement('section');
chat.id='rm-chat';
chat.hidden=true;
chat.setAttribute('aria-labelledby','rm-titulo');
chat.innerHTML=`
  <div class="rm-top"><img src="img/favicon.png" width="38" height="38" alt="">
    <div><strong id="rm-titulo">Raymundo Motos</strong><small>Asistente virtual</small></div>
    <button type="button" aria-label="Cerrar asistente">${icono('cerrar')}</button>
  </div>
  <div class="rm-mensajes" role="log" aria-label="Conversación con el asistente">
    <p class="rm-respuesta">¡Hola! ¿Qué moto buscas? Dime el modelo o cuánto quieres gastar y te muestro opciones.</p>
    <div class="rm-preguntas">
      <button type="button">Ver motos eléctricas</button>
      <button type="button">Motos hasta S/ 4,000</button>
      <button type="button">Ubicación y horarios</button>
    </div>
  </div>
  <form><input aria-label="Pregunta al asistente" placeholder="Escribe tu consulta…" required maxlength="600" autocomplete="off">
    <button aria-label="Enviar consulta"><svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 9-18 9 3-9-3-9Zm3 9h15"/></svg></button>
  </form>
  <a class="rm-asesor" target="_blank" rel="noopener noreferrer">${WHATSAPP_SVG} Hablar con un asesor por WhatsApp</a>`;
document.body.append(abrirChat,chat);
const log=chat.querySelector('[role=log]');
const campo=chat.querySelector('input');
const asesor=chat.querySelector('.rm-asesor');
asesor.href=enlaceWhatsapp('Hola Raymundo Motos, quisiera hablar con un asesor.');
let modelo='';
function mostrar(abierto){
  chat.hidden=!abierto;
  abrirChat.setAttribute('aria-expanded',String(abierto));
  if(!abierto)abrirChat.focus();
  else if(matchMedia('(pointer:fine)').matches)campo.focus({preventScroll:true});
  else chat.querySelector('button').focus({preventScroll:true});
}
abrirChat.onclick=()=>mostrar(chat.hidden);
chat.querySelector('.rm-top button').onclick=()=>mostrar(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!chat.hidden)mostrar(false)});
function preguntar(texto){
  if(!texto)return;
  const pregunta=document.createElement('p');
  pregunta.className='rm-cliente';
  pregunta.textContent=texto;
  log.append(pregunta);
  const r=responderMoto(texto,MARCAS,modelo);
  modelo=r.modelo;
  const respuesta=document.createElement('div');
  respuesta.className='rm-respuesta';
  const mensaje=r.pausa?'Pulsa «Hablar con un asesor por WhatsApp» para contactar a la tienda. Atendemos todos los días de 9 a. m. a 10 p. m.':r.texto;
  for(const linea of mensaje.split('\n')){
    const url=linea.match(/^https:\/\/raymundo-motos\.vercel\.app\/(producto\.html\?[^\s]+|marca\.html[^\s]*|como-comprar\.html|#tienda)$/);
    if(url){
      const a=document.createElement('a');
      a.href=url[1];
      a.textContent=url[1].startsWith('producto')?'Ver ficha de la moto →':url[1]==='#tienda'?'Ver ubicación →':url[1].startsWith('marca')?'Abrir catálogo →':'Cómo comprar →';
      if(url[1]==='#tienda')a.onclick=()=>mostrar(false);
      respuesta.append(a);
    }else if(linea.startsWith('• ')&&linea.includes(' · S/ ')){
      const elegir=document.createElement('button');
      elegir.type='button';
      elegir.textContent=linea.slice(2);
      elegir.onclick=()=>preguntar(linea.slice(2).split(' · S/ ')[0]);
      respuesta.append(elegir);
    }else if(linea.trim()){
      const p=document.createElement('p');
      p.textContent=linea.replaceAll('*','')
        .replace('Envía el PDF por este chat','Envía el PDF por WhatsApp')
        .replace(/escribe asesor/g,'usa el botón de WhatsApp');
      respuesta.append(p);
    }
  }
  if(modelo){
    const seleccionado=todosLosProductos().find(x=>x.producto.id===modelo);
    if(seleccionado){
      const {marca,producto}=seleccionado;
      asesor.href=enlaceWhatsapp('Hola, quisiera consultar por '+marca.nombre+' '+producto.nombre+'.');
      if(respuesta.querySelector('a')?.href.includes('producto.html')){
        const imagen=new Image();
        imagen.alt=producto.nombre;imagen.src=producto.colores[0].img;
        respuesta.prepend(imagen);
      }
    }
  }else if(!r.pausa)asesor.href=enlaceWhatsapp('Hola Raymundo Motos, quisiera hablar con un asesor.');
  log.append(respuesta);
  log.scrollTop=respuesta.offsetHeight>log.clientHeight?log.scrollHeight-respuesta.offsetHeight-16:log.scrollHeight;
}
chat.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  preguntar(campo.value.trim());
  campo.value='';
  campo.focus({preventScroll:true});
};
for(const b of chat.querySelectorAll('.rm-preguntas button'))b.onclick=()=>preguntar(b.textContent);
