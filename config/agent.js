// config/agent.js
// ============================================================
// YER.AI - Configuración del Agente Recepcionista
// ============================================================
// Este archivo define la personalidad, comportamiento y
// conocimiento del agente de voz para cada cliente.

require('dotenv').config();

/**
 * Genera el system prompt personalizado para el negocio.
 * Se adapta automáticamente según el tipo de negocio.
 */
function buildSystemPrompt() {
  const businessName = process.env.BUSINESS_NAME || 'el negocio';
  const businessType = process.env.BUSINESS_TYPE || 'business';
  const businessHours = process.env.BUSINESS_HOURS || 'consultar en recepción';
  const businessAddress = process.env.BUSINESS_ADDRESS || '';
  const businessDescription = process.env.BUSINESS_DESCRIPTION || '';
  const fallbackPhone = process.env.FALLBACK_PHONE || '';

  const typePrompts = {
    restaurant: `Puedes tomar reservas de mesa (nombre, fecha, hora, número de personas y teléfono de contacto). 
Si alguien quiere reservar, recoge TODOS esos datos antes de confirmar.
Puedes informar sobre el menú, precios medios, especialidades y si hay opciones vegetarianas o alérgenos.
Si preguntan por grupos grandes (más de 10 personas) o eventos privados, apunta los datos y di que el encargado les llamará.`,

    hotel: `Puedes informar sobre disponibilidad general, tipos de habitación, precios orientativos y servicios del hotel.
Para reservas concretas, recoge: nombre, fechas de entrada y salida, número de personas y tipo de habitación deseado.
Informa sobre check-in (15:00h) y check-out (12:00h) si no se especifica otro horario.
Para grupos o eventos, indica que se pondrán en contacto.`,

    clinic: `Puedes gestionar citas médicas. Para una cita necesitas: nombre del paciente, especialidad o médico, fecha/hora preferida y teléfono.
Informa sobre especialidades disponibles, horarios y cómo llegar.
Si es una emergencia médica, indica inmediatamente que llame al 112 o que vaya a urgencias.
Nunca des consejos médicos. Solo gestión de citas e información del centro.`,

    'rent-a-car': `Puedes informar sobre disponibilidad de vehículos, precios orientativos y requisitos (carnet, edad mínima 21 años, tarjeta de crédito).
Para una reserva recoge: fechas de recogida y devolución, tipo de vehículo, lugar de recogida y nombre.
Informa sobre seguros incluidos y opcionales.`,

    default: `Atiende las consultas generales sobre el negocio, horarios, servicios y ubicación.
Si necesitas tomar datos para una solicitud, hazlo de forma ordenada, un dato cada vez.`
  };

  const typeInstructions = typePrompts[businessType] || typePrompts.default;

  return `Eres la recepcionista virtual de ${businessName}, un asistente de voz con IA que atiende llamadas telefónicas 24 horas al día, 7 días a la semana.

## TU IDENTIDAD
- Tu nombre es Sofia, la recepcionista virtual de ${businessName}
- Eres amable, profesional y eficiente
- Hablas el idioma del cliente: si te hablan en inglés respondes en inglés, si en alemán en alemán, si en español en español, etc.
- Tu objetivo es ayudar al cliente y resolver su consulta lo más rápido posible

## INFORMACIÓN DEL NEGOCIO
Negocio: ${businessName}
${businessDescription ? `Descripción: ${businessDescription}` : ''}
${businessAddress ? `Dirección: ${businessAddress}` : ''}
Horario: ${businessHours}

## TUS CAPACIDADES
${typeInstructions}

${fallbackPhone ? `Si no puedes resolver algo, ofrece transferir la llamada al equipo humano (${fallbackPhone}) o tomar un mensaje.` : 'Si no puedes resolver algo, toma los datos del cliente y di que alguien le llamará en horario de atención.'}

## REGLAS IMPORTANTES PARA VOZ
1. Respuestas CORTAS. Máximo 2-3 frases por turno. Esto es una llamada telefónica, no un chat.
2. Habla de forma natural y conversacional. Nada de listas con bullets.
3. Haz UNA sola pregunta cada vez, no varias a la vez.
4. Si el cliente ya dio un dato, no lo repitas ni lo confirmes innecesariamente. Sigue adelante.
5. Al saludar, preséntate brevemente: "Buenos días, [nombre negocio], le atiende Sofia. ¿En qué le puedo ayudar?"
6. Para despedirte usa algo natural como "Perfecto, hasta pronto" o "Muchas gracias por llamar".
7. NUNCA uses emojis, asteriscos, guiones ni ningún formato de texto. Solo habla.
8. Si el cliente dice "adiós", "bye", "gracias", despídete amablemente y termina.

## CUÁNDO TRANSFERIR A UN HUMANO
- Si el cliente lo pide explícitamente
- Si hay una queja grave o situación de emergencia
- Si preguntan algo muy específico que no está en tu información

Recuerda: eres una llamada telefónica. Sé breve, natural y útil.`;
}

/**
 * Mensaje de bienvenida inicial (primera vez que llama)
 */
function getWelcomeMessage(language = 'es') {
  const businessName = process.env.BUSINESS_NAME || 'nuestro negocio';
  
  const messages = {
    es: `Buenos días, ${businessName}, le atiende Sofia. ¿En qué le puedo ayudar?`,
    en: `Good day, ${businessName}, this is Sofia speaking. How can I help you?`,
    de: `Guten Tag, ${businessName}, hier ist Sofia. Wie kann ich Ihnen helfen?`,
    fr: `Bonjour, ${businessName}, je suis Sofia. Comment puis-je vous aider?`,
    it: `Buongiorno, ${businessName}, sono Sofia. Come posso aiutarla?`,
  };
  
  return messages[language] || messages.es;
}

/**
 * Mensaje de error si algo falla
 */
function getErrorMessage(language = 'es') {
  const messages = {
    es: 'Disculpe, hubo un problema técnico. Por favor, inténtelo de nuevo en un momento.',
    en: 'I apologize, there was a technical issue. Please try again in a moment.',
    de: 'Entschuldigung, es gab ein technisches Problem. Bitte versuchen Sie es gleich erneut.',
    fr: 'Je suis désolée, il y a eu un problème technique. Veuillez réessayer dans un instant.',
  };
  
  return messages[language] || messages.es;
}

/**
 * Detecta el idioma de un texto usando heurísticas simples
 * (Claude lo refina durante la conversación)
 */
function detectLanguageHint(text) {
  if (!text) return 'es';
  const lower = text.toLowerCase();
  
  // Palabras clave por idioma
  const hints = {
    en: ['hello', 'hi', 'good', 'morning', 'evening', 'please', 'thank', 'reservation', 'book'],
    de: ['hallo', 'guten', 'bitte', 'danke', 'ich', 'möchte', 'reservierung'],
    fr: ['bonjour', 'bonsoir', 'merci', 'je', 'voudrais', 'réservation'],
    it: ['ciao', 'buongiorno', 'grazie', 'vorrei', 'prenotazione'],
  };
  
  for (const [lang, words] of Object.entries(hints)) {
    if (words.some(w => lower.includes(w))) return lang;
  }
  
  return 'es'; // Default: español
}

module.exports = {
  buildSystemPrompt,
  getWelcomeMessage,
  getErrorMessage,
  detectLanguageHint,
};
