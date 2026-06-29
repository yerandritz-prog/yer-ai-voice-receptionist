// services/elevenlabs.js
// ============================================================
// YER.AI - Servicio de Text-to-Speech con ElevenLabs
// ============================================================
// Convierte el texto de Claude en audio natural y lo sirve
// como un archivo MP3 que Twilio puede reproducir en la llamada.

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Directorio temporal para audio generado
const AUDIO_DIR = path.join(__dirname, '../public/audio');

// Asegurarnos de que el directorio existe
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

// ── Configuración de voces por idioma ────────────────────────
// ElevenLabs tiene voces específicas por idioma para mejor calidad.
// Puedes cambiar estos IDs por voces clonadas o de tu preferencia.
const VOICE_IDS = {
  // Voz por defecto configurada en .env
  default: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
  
  // Voces multilingüe recomendadas (IDs de ElevenLabs públicos)
  // Nota: con eleven_multilingual_v2 una sola voz habla todos los idiomas
  es: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM', // Rachel (multilingual)
  en: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
  de: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
  fr: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
  it: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
};

// Configuración de voz (velocidad, estabilidad, etc.)
const VOICE_SETTINGS = {
  stability: 0.5,          // 0-1: más alto = más estable/monótono
  similarity_boost: 0.75,  // 0-1: más alto = más parecido a la voz original
  style: 0.3,              // 0-1: expresividad
  use_speaker_boost: true, // Mejora calidad para llamadas
};

/**
 * Genera audio TTS a partir de texto y lo guarda como archivo MP3
 * 
 * @param {string} text - Texto a convertir en voz
 * @param {string} language - Código de idioma ('es', 'en', 'de', etc.)
 * @param {string} callSid - ID de la llamada (para naming del archivo)
 * @returns {Promise<string>} - Nombre del archivo generado
 */
async function generateAudio(text, language = 'es', callSid = '') {
  // Limpiar el texto para TTS (quitar caracteres especiales)
  const cleanText = sanitizeForTTS(text);
  
  if (!cleanText || cleanText.trim().length === 0) {
    throw new Error('Texto vacío para TTS');
  }
  
  const voiceId = VOICE_IDS[language] || VOICE_IDS.default;
  const model = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
  const filename = `audio_${callSid || uuidv4()}_${Date.now()}.mp3`;
  const filepath = path.join(AUDIO_DIR, filename);
  
  console.log(`[ElevenLabs] Generando audio | Idioma: ${language} | Texto: "${cleanText.substring(0, 60)}..."`);
  
  try {
    const response = await axios({
      method: 'POST',
      url: `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg',
      },
      data: {
        text: cleanText,
        model_id: model,
        voice_settings: VOICE_SETTINGS,
      },
      responseType: 'arraybuffer',
      timeout: 15000, // 15 segundos timeout
    });
    
    // Guardar el audio en disco
    fs.writeFileSync(filepath, Buffer.from(response.data));
    
    console.log(`[ElevenLabs] Audio generado: ${filename} (${Math.round(response.data.byteLength / 1024)}KB)`);
    
    return filename;
    
  } catch (error) {
    if (error.response) {
      const status = error.response.status;
      if (status === 401) {
        throw new Error('ElevenLabs: API key inválida. Revisa ELEVENLABS_API_KEY en .env');
      } else if (status === 422) {
        throw new Error('ElevenLabs: Voice ID inválido. Revisa ELEVENLABS_VOICE_ID en .env');
      } else if (status === 429) {
        throw new Error('ElevenLabs: Límite de caracteres alcanzado. Revisa tu plan.');
      }
    }
    throw new Error(`ElevenLabs error: ${error.message}`);
  }
}

/**
 * Obtiene la URL pública de un archivo de audio
 */
function getAudioUrl(filename) {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  return `${baseUrl}/audio/${filename}`;
}

/**
 * Limpia archivos de audio antiguos (más de 5 minutos)
 * Para evitar que /public/audio se llene de archivos
 */
function cleanupOldAudioFiles() {
  try {
    const files = fs.readdirSync(AUDIO_DIR);
    const now = Date.now();
    const maxAge = 5 * 60 * 1000; // 5 minutos en ms
    
    let deleted = 0;
    for (const file of files) {
      if (!file.endsWith('.mp3')) continue;
      
      const filepath = path.join(AUDIO_DIR, file);
      const stats = fs.statSync(filepath);
      
      if (now - stats.mtimeMs > maxAge) {
        fs.unlinkSync(filepath);
        deleted++;
      }
    }
    
    if (deleted > 0) {
      console.log(`[ElevenLabs] Limpieza: ${deleted} archivos de audio eliminados`);
    }
  } catch (error) {
    console.error('[ElevenLabs] Error en limpieza:', error.message);
  }
}

/**
 * Limpia el texto para que suene natural en TTS:
 * - Quita markdown y caracteres de formato
 * - Expande abreviaciones
 * - Normaliza puntuación
 */
function sanitizeForTTS(text) {
  return text
    // Quitar markdown
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/#{1,6}\s/g, '')
    .replace(/`/g, '')
    // Quitar listas con guión o asterisco al inicio de línea
    .replace(/^\s*[-*]\s+/gm, '')
    // Expandir abreviaciones comunes
    .replace(/\bpax\b/gi, 'personas')
    .replace(/\bpax\./gi, 'personas')
    .replace(/\btlf\b/gi, 'teléfono')
    .replace(/\bResto\b/g, 'restaurante')
    // Normalizar saltos de línea múltiples
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    // Quitar paréntesis con contenido técnico
    .replace(/\([^)]*\)/g, '')
    // Quitar espacios múltiples
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Limpiar archivos viejos cada 5 minutos
setInterval(cleanupOldAudioFiles, 5 * 60 * 1000);

module.exports = {
  generateAudio,
  getAudioUrl,
  cleanupOldAudioFiles,
  sanitizeForTTS,
};
