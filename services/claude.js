// services/claude.js
// ============================================================
// YER.AI - Servicio de IA con Claude (Anthropic)
// ============================================================
// Gestiona el historial de conversación por llamada y
// genera respuestas inteligentes para el agente de voz.

const Anthropic = require('@anthropic-ai/sdk');
const { buildSystemPrompt } = require('../config/agent');

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ── Gestión de sesiones de conversación ─────────────────────
// Map: callSid → { messages, language, startTime, metadata }
const sessions = new Map();

/**
 * Crea una nueva sesión de conversación para una llamada
 */
function createSession(callSid, metadata = {}) {
  sessions.set(callSid, {
    messages: [],          // Historial de mensajes de la conversación
    language: 'es',        // Idioma detectado (se actualiza dinámicamente)
    startTime: Date.now(), // Inicio de llamada
    turns: 0,              // Número de turnos de conversación
    metadata: {
      callerNumber: metadata.callerNumber || 'unknown',
      callerCity: metadata.callerCity || '',
      ...metadata,
    },
  });
  
  console.log(`[Claude] Nueva sesión creada: ${callSid}`);
  return sessions.get(callSid);
}

/**
 * Obtiene la sesión existente o crea una nueva
 */
function getOrCreateSession(callSid, metadata = {}) {
  if (!sessions.has(callSid)) {
    return createSession(callSid, metadata);
  }
  return sessions.get(callSid);
}

/**
 * Destruye la sesión al finalizar la llamada
 */
function destroySession(callSid) {
  if (sessions.has(callSid)) {
    const session = sessions.get(callSid);
    const duration = Math.round((Date.now() - session.startTime) / 1000);
    console.log(`[Claude] Sesión finalizada: ${callSid} | Duración: ${duration}s | Turnos: ${session.turns}`);
    sessions.delete(callSid);
  }
}

/**
 * Genera una respuesta del agente dado el input del usuario
 * 
 * @param {string} callSid - ID único de la llamada (de Twilio)
 * @param {string} userInput - Lo que dijo el usuario (transcripción)
 * @param {object} metadata - Info adicional de la llamada
 * @returns {Promise<{text: string, language: string}>}
 */
async function generateResponse(callSid, userInput, metadata = {}) {
  const session = getOrCreateSession(callSid, metadata);
  
  // Añadir mensaje del usuario al historial
  session.messages.push({
    role: 'user',
    content: userInput,
  });
  
  session.turns += 1;
  
  console.log(`[Claude] Llamada ${callSid} | Turno ${session.turns} | Input: "${userInput.substring(0, 80)}..."`);
  
  try {
    // Llamar a la API de Claude
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 300, // Respuestas cortas para voz
      system: buildSystemPrompt(),
      messages: session.messages,
    });
    
    const assistantText = response.content[0].text;
    
    // Añadir respuesta al historial
    session.messages.push({
      role: 'assistant',
      content: assistantText,
    });
    
    // Detectar idioma de la respuesta para ajustar TTS
    const language = detectResponseLanguage(assistantText);
    session.language = language;
    
    console.log(`[Claude] Respuesta generada (${language}): "${assistantText.substring(0, 80)}..."`);
    
    return {
      text: assistantText,
      language: language,
      turns: session.turns,
    };
    
  } catch (error) {
    console.error(`[Claude] Error en API:`, error.message);
    throw error;
  }
}

/**
 * Detecta el idioma principal de un texto.
 * Usa palabras únicas de cada idioma para evitar falsos positivos.
 * El español es el default - solo cambia si hay señales claras de otro idioma.
 */
function detectResponseLanguage(text) {
  if (!text) return 'es';
  const lower = text.toLowerCase();
  
  // Palabras MUY específicas de cada idioma (que no aparecen en español)
  const detectors = [
    { lang: 'en', words: ['the ', ' you ', ' and ', 'hello', 'thank you', 'please', 'how can', 'good morning', 'reservation'], threshold: 2 },
    { lang: 'de', words: ['ich ', 'sie ', ' der ', ' die ', ' das ', ' und ', 'guten', 'danke', 'bitte', 'möchte', 'können'], threshold: 2 },
    { lang: 'fr', words: ['bonjour', 'merci', ' je ', ' vous ', ' les ', 'bonsoir', 'désolé', 'pouvez'], threshold: 2 },
    { lang: 'it', words: ['buongiorno', 'grazie', 'prego', 'arrivederci', 'benvenuto', 'disponibile'], threshold: 1 },
  ];
  
  let maxScore = 0;
  let detectedLang = 'es'; // Español es el idioma por defecto
  
  for (const detector of detectors) {
    const score = detector.words.filter(w => lower.includes(w)).length;
    // Solo cambiar de español si supera el umbral
    if (score >= detector.threshold && score > maxScore) {
      maxScore = score;
      detectedLang = detector.lang;
    }
  }
  
  return detectedLang;
}

/**
 * Obtiene el historial de una sesión (para logs)
 */
function getSessionHistory(callSid) {
  return sessions.get(callSid) || null;
}

/**
 * Obtiene estadísticas de sesiones activas
 */
function getActiveSessionsStats() {
  return {
    activeCalls: sessions.size,
    sessions: Array.from(sessions.entries()).map(([sid, session]) => ({
      callSid: sid,
      turns: session.turns,
      language: session.language,
      duration: Math.round((Date.now() - session.startTime) / 1000),
      caller: session.metadata.callerNumber,
    })),
  };
}

module.exports = {
  generateResponse,
  createSession,
  destroySession,
  getSessionHistory,
  getActiveSessionsStats,
};
