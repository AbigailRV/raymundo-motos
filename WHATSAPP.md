# WhatsApp de Raymundo Motos

En la portada, el botón Asistente abre el chat web. Usa el catálogo público en el navegador sin enviar consultas al servidor. El enlace a WhatsApp abre un mensaje para que el cliente lo revise y lo envíe. La automatización dentro de WhatsApp es independiente y está desactivada por defecto.

## Conexión con Meta

1. Comprueba con el titular si ya está conectado a la plataforma. Para mantener la aplicación del celular, usa el [alta compatible con coexistencia](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) cuando Meta la ofrezca. Detén el proceso si solicita eliminar o desconectar la cuenta. Esta implementación requiere acceso directo a los eventos y a la API de Meta. Un proveedor con API propia puede requerir adaptación.
2. Configura en Vercel, solo en el entorno Production, las variables de servidor indicadas abajo. No compartas claves por chat ni las guardes en el repositorio. Vuelve a desplegar después de cambiarlas.
3. En la aplicación de Meta configura la URL https://raymundo-motos.vercel.app/api/whatsapp con el valor de WA_VERIFY_TOKEN. Suscribe la aplicación a la cuenta de WhatsApp Business y al campo messages. Para detectar respuestas manuales desde el celular, suscribe también smb_message_echoes si está disponible.
4. Confirma que el identificador corresponde a la tienda y que el titular quiere activar el servicio. Configura WA_ENABLED en true únicamente cuando esté listo y vuelve a desplegar. Activa las respuestas y verifica desde un número de prueba autorizado. Si hay respuestas duplicadas revisa los saludos y mensajes de ausencia de la aplicación. Para pausar las respuestas por WhatsApp, elimina WA_ENABLED y vuelve a desplegar.

| Variable | Valor |
| --- | --- |
| WA_PHONE_ID | ID de número en Meta, distinto del teléfono |
| WA_ACCESS_TOKEN | Token de servidor con acceso de mensajería a ese número |
| WA_APP_SECRET | Secreto de la app de Meta para comprobar la firma |
| WA_VERIFY_TOKEN | Cadena aleatoria privada elegida para verificar el webhook |
| WA_GRAPH_VERSION | Versión de Graph API, opcional |

## Alcance

Solo contesta mensajes entrantes de texto recientes. Los documentos, audios y fotos quedan para el equipo. No verifica pagos ni stock. Si el cliente pide un asesor, refiere un pedido web o se recibe un eco del vendedor, pausa ese chat 24 horas. El vendedor debe atenderlo en WhatsApp. No se genera una notificación aparte.

Para evitar duplicados se reserva cada mensaje antes de enviar. Si falla el envío, el equipo debe atenderlo manualmente. El registro privado conserva identificadores seudonimizados, la referencia al modelo durante 15 minutos y marcas de pausa y deduplicación por 24 horas. Se purgan al procesar nuevos eventos. El asistente no guarda el texto en ese registro ni envía las conversaciones a modelos externos.
