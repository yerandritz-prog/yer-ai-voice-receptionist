// routes/voice.js
// ============================================================
// YER.AI - Rutas de Twilio para manejo de llamadas de voz
// ============================================================
// Estas rutas son los webhooks que Twilio llama cuando:
//   1. Entra una llamada nueva (/voice/incoming)
//   2. El usuario habla y Twilio transcribe (/voice/gather)
//   3. La llamada termina (/voice/status)
//
// FLUJO DE UNA LLAMADA:
// Llamada → /incoming → Saludo + Escuchar
//                            ↓
//                     Usuario habla
//                            ↓
//                       /gather → Claude → ElevenLabs → Audio
//                            ↓
//                     Volver a escuchar (loop)
//                            ↓
//                    Usuario dice adiós
//                            ↓
//                       /status → Guardar log

const express = require('express');
const router = express.Router();
const twilio = require('twilio');
const { VoiceResponse } = twilio.twiml;

const claudeService = require('../services/claude');
const elevenLabsService = require('../services/elevenlabs');
const callLogger = require('../services/callLogger');
const { getWelcomeMessage, getErrorMessage, detectLanguageHint } = require('../config/agent');

// ── Middleware: verificar firma de Twilio ────────────────────
// En producción, valida que la petición viene de Twilio de verdad.
// Desactivar en desarrollo local con SKIP_TWILIO_VALIDATION=true
function validateTwilioRequest(req, res, next) {
  if (process.env.SKIP_TWILIO_VALIDATION === 'true') {
    return next();
  }
  
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    console.warn('[Twilio] TWILIO_AUTH_TOKEN no configurado. Saltando validación.');
    return next();
  }
  
  // Twilio firma cada request con HMAC-SHA1
  const signature = req.headers['x-twilio-signature'];
  const url = `${process.env.BASE_URL}${req.originalUrl}`;
  
  const isValid = twilio.validateRequest(authToken, signature, url, req.body);
  
  if (!isValid) {
    console.error('[Twilio] Firma inválida - posible request no autorizado');
    return res.status(403).send('Forbidden');
  }
  
  next();
}

// ── RUTA 1: Llamada entrante ─────────────────────────────────
// Twilio llama a esta URL cuando entra una llamada.
// Respondemos con un saludo y activamos la escucha.
router.post('/incoming', validateTwilioRequest, async (req, res) => {
  const callSid = req.body.CallSid;
  const callerNumber = req.body.From;
  const callerCity = req.body.CallerCity || '';
  const callerCountry = req.body.CallerCountry || '';
  
  console.log(`\n[Voice] 📞 LLAMADA ENTRANTE | SID: ${callSid} | De: ${callerNumber} (${callerCity}, ${callerCountry})`);
  
  // Registrar inicio de llamada
  callLogger.logCallStart(callSid, {
    callerNumber,
    callerCity,
    callerCountry,
    language: 'es',
  });
  
  // Crear sesión de Claude para esta llamada
  claudeService.createSession(callSid, {
    callerNumber,
    callerCity,
    callerCountry,
  });
  
  const twiml = new VoiceResponse();
  
  try {
    // Generar saludo con ElevenLabs
    const welcomeText = getWelcomeMessage('es');
    const audioFile = await elevenLabsService.generateAudio(welcomeText, 'es', callSid);
    const audioUrl = elevenLabsService.getAudioUrl(audioFile);
    
    // Reproducir saludo y luego escuchar al usuario
    const gather = twiml.gather({
      input: 'speech',
      action: '/voice/gather',
      method: 'POST',
      timeout: 8,          // Esperar 8 segundos antes de timeout
      speechTimeout: 'auto', // Detectar fin de frase automáticamente
      language: 'es-ES',   // Idioma de reconocimiento por defecto
      hints: buildSpeechHints(), // Ayuda al reconocimiento
      profanityFilter: false,
    });
    
    gather.play(audioUrl);
    
    // Si no dice nada, volver a preguntar
    twiml.redirect('/voice/incoming');
    
  } catch (error) {
    console.error(`[Voice] Error en saludo:`, error.message);
    
    // Fallback: usar TTS de Twilio si ElevenLabs falla
    const gather = twiml.gather({
      input: 'speech',
      action: '/voice/gather',
      method: 'POST',
      timeout: 8,
      speechTimeout: 'auto',
      language: 'es-ES',
    });
    
    gather.say({
      language: 'es-ES',
      voice: 'Polly.Conchita',
    }, getWelcomeMessage('es'));
  }
  
  res.type('text/xml');
  res.send(twiml.toString());
});

// ── RUTA 2: Procesar lo que dijo el usuario ──────────────────
// Twilio llama aquí con la transcripción de lo que dijo el usuario.
// Generamos respuesta con Claude y la convertimos a audio con ElevenLabs.
router.post('/gather', validateTwilioRequest, async (req, res) => {
  const callSid = req.body.CallSid;
  const userSpeech = req.body.SpeechResult || '';
  const confidence = parseFloat(req.body.Confidence || '0');
  
  console.log(`[Voice] Usuario dijo: "${userSpeech}" (confianza: ${Math.round(confidence * 100)}%)`);
  
  const twiml = new VoiceResponse();
  
  // Si no hubo transcripción, pedir que repita
  if (!userSpeech || userSpeech.trim().length === 0) {
    console.log(`[Voice] No se captó audio. Pidiendo que repita.`);
    
    const retryGather = twiml.gather({
      input: 'speech',
      action: '/voice/gather',
      method: 'POST',
      timeout: 8,
      speechTimeout: 'auto',
      language: 'es-ES',
    });
    
    retryGather.say({
      language: 'es-ES',
      voice: 'Polly.Conchita',
    }, 'Disculpe, no le he escuchado bien. ¿Puede repetirlo?');
    
    res.type('text/xml');
    return res.send(twiml.toString());
  }
  
  try {
    // Detectar idioma para ajustar el reconocimiento de voz
    const languageHint = detectLanguageHint(userSpeech);
    
    // Generar respuesta con Claude
    const { text: agentResponse, language } = await claudeService.generateResponse(
      callSid,
      userSpeech,
      { callerNumber: req.body.From }
    );
    
    // Registrar el turno en el log
    callLogger.logTurn(callSid, userSpeech, agentResponse);
    
    // Detectar si el usuario quiere terminar la llamada
    const isGoodbye = detectGoodbye(userSpeech, agentResponse);
    
    if (isGoodbye) {
      // Generar audio de despedida y colgar
      console.log(`[Voice] Detectado cierre de llamada.`);
      
      try {
        const audioFile = await elevenLabsService.generateAudio(agentResponse, language, callSid);
        const audioUrl = elevenLabsService.getAudioUrl(audioFile);
        twiml.play(audioUrl);
      } catch (err) {
        twiml.say({ language: `${language}-${language.toUpperCase()}`, voice: 'Polly.Conchita' }, agentResponse);
      }
      
      twiml.hangup();
      
    } else {
      // Generar audio con ElevenLabs y volver a escuchar
      const gather = twiml.gather({
        input: 'speech',
        action: '/voice/gather',
        method: 'POST',
        timeout: 8,
        speechTimeout: 'auto',
        language: getTwilioLanguage(language), // Adaptar al idioma detectado
        hints: buildSpeechHints(language),
      });
      
      try {
        // Intentar con ElevenLabs primero
        const audioFile = await elevenLabsService.generateAudio(agentResponse, language, callSid);
        const audioUrl = elevenLabsService.getAudioUrl(audioFile);
        gather.play(audioUrl);
        
      } catch (elevenLabsError) {
        // Fallback: TTS de Twilio/Polly si ElevenLabs falla
        console.warn(`[Voice] ElevenLabs falló, usando Polly: ${elevenLabsError.message}`);
        const twilioVoice = getTwilioVoice(language);
        gather.say(twilioVoice, agentResponse);
      }
      
      // Timeout: si no dice nada, recordar que seguimos en línea
      twiml.say({
        language: getTwilioLanguage(language),
      }, language === 'en' ? 'Are you still there?' : '¿Sigue ahí?');
      twiml.redirect('/voice/incoming');
    }
    
  } catch (error) {
    console.error(`[Voice] Error procesando respuesta:`, error.message);
    
    // Error fatal: disculparse y colgar
    const errorMsg = getErrorMessage('es');
    twiml.say({ language: 'es-ES', voice: 'Polly.Conchita' }, errorMsg);
    twiml.hangup();
  }
  
  res.type('text/xml');
  res.send(twiml.toString());
});

// ── RUTA 3: Estado de la llamada ─────────────────────────────
// Twilio llama aquí cuando la llamada termina o cambia de estado.
router.post('/status', async (req, res) => {
  const callSid = req.body.CallSid;
  const callStatus = req.body.CallStatus;
  const callDuration = req.body.CallDuration;
  
  console.log(`[Voice] Estado de llamada ${callSid}: ${callStatus} (${callDuration}s)`);
  
  if (['completed', 'busy', 'no-answer', 'canceled', 'failed'].includes(callStatus)) {
    // Destruir sesión de Claude
    claudeService.destroySession(callSid);
    
    // Registrar fin de llamada
    callLogger.logCallEnd(callSid);
  }
  
  res.sendStatus(200);
});

// ── RUTA 4: Test de health ────────────────────────────────────
router.get('/test', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Yer.AI Voice Receptionist funcionando',
    timestamp: new Date().toISOString(),
    activeSessions: claudeService.getActiveSessionsStats(),
  });
});

// ── Helpers ─────────────────────────────────────────────────

/**
 * Detecta si la conversación está terminando
 */
function detectGoodbye(userText, agentText) {
  const goodbyes = [
    'adiós', 'adios', 'hasta luego', 'hasta pronto', 'gracias adiós',
    'goodbye', 'bye', 'see you', 'thank you goodbye',
    'auf wiedersehen', 'tschüss',
    'au revoir', 'merci au revoir',
    'arrivederci', 'grazie arrivederci',
  ];
  
  const combined = (userText + ' ' + agentText).toLowerCase();
  return goodbyes.some(g => combined.includes(g));
}

/**
 * Convierte código de idioma al formato de Twilio
 */
function getTwilioLanguage(lang) {
  const map = {
    es: 'es-ES',
    en: 'en-US',
    de: 'de-DE',
    fr: 'fr-FR',
    it: 'it-IT',
    pt: 'pt-PT',
  };
  return map[lang] || 'es-ES';
}

/**
 * Obtiene la voz de Polly de Twilio según idioma (fallback)
 */
function getTwilioVoice(lang) {
  const voices = {
    es: { language: 'es-ES', voice: 'Polly.Conchita' },
    en: { language: 'en-US', voice: 'Polly.Joanna' },
    de: { language: 'de-DE', voice: 'Polly.Marlene' },
    fr: { language: 'fr-FR', voice: 'Polly.Celine' },
    it: { language: 'it-IT', voice: 'Polly.Carla' },
  };
  return voices[lang] || voices.es;
}

/**
 * Genera hints de reconocimiento de voz para Twilio
 * Ayuda a mejorar la precisión del Speech-to-Text
 */
function buildSpeechHints(lang = 'es') {
  const common = 'reserva, reservar, información, mesa, personas, fecha, hora, teléfono';
  const en = 'reservation, book, table, people, date, time, information, menu';
  const de = 'reservierung, tisch, personen, datum, uhrzeit, information, speisekarte';
  
  const hints = {
    es: common,
    en: en,
    de: de,
  };
  
  return hints[lang] || common;
}

module.exports = router;
