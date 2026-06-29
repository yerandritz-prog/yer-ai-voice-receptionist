// services/callLogger.js
// ============================================================
// YER.AI - Sistema de registro de llamadas
// ============================================================
// Guarda logs de todas las llamadas para que el cliente
// pueda ver quién llamó, qué preguntó y cómo fue atendido.

const fs = require('fs');
const path = require('path');

const LOGS_DIR = path.join(__dirname, '../logs');
const LOGS_FILE = path.join(LOGS_DIR, 'calls.json');

// Crear directorio si no existe
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

// Inicializar archivo si no existe
if (!fs.existsSync(LOGS_FILE)) {
  fs.writeFileSync(LOGS_FILE, JSON.stringify([], null, 2));
}

/**
 * Registra el inicio de una llamada
 */
function logCallStart(callSid, data) {
  if (process.env.ENABLE_CALL_LOGS !== 'true') return;
  
  const calls = readLogs();
  
  calls.unshift({
    callSid,
    status: 'in-progress',
    startTime: new Date().toISOString(),
    endTime: null,
    duration: null,
    caller: data.callerNumber || 'unknown',
    callerCity: data.callerCity || '',
    callerCountry: data.callerCountry || '',
    language: data.language || 'es',
    turns: 0,
    transcript: [],
    summary: null,
  });
  
  // Mantener máximo 500 registros
  if (calls.length > 500) calls.splice(500);
  
  writeLogs(calls);
}

/**
 * Añade un turno al transcript de la llamada
 */
function logTurn(callSid, userSaid, agentSaid) {
  if (process.env.ENABLE_CALL_LOGS !== 'true') return;
  
  const calls = readLogs();
  const call = calls.find(c => c.callSid === callSid);
  
  if (call) {
    call.turns += 1;
    call.transcript.push({
      turn: call.turns,
      time: new Date().toISOString(),
      user: userSaid,
      agent: agentSaid,
    });
    writeLogs(calls);
  }
}

/**
 * Registra el fin de una llamada
 */
function logCallEnd(callSid, summary = null) {
  if (process.env.ENABLE_CALL_LOGS !== 'true') return;
  
  const calls = readLogs();
  const call = calls.find(c => c.callSid === callSid);
  
  if (call) {
    call.status = 'completed';
    call.endTime = new Date().toISOString();
    call.summary = summary;
    
    // Calcular duración
    if (call.startTime) {
      const start = new Date(call.startTime);
      const end = new Date(call.endTime);
      call.duration = Math.round((end - start) / 1000); // en segundos
    }
    
    writeLogs(calls);
    console.log(`[Logger] Llamada ${callSid} registrada | Duración: ${call.duration}s | Turnos: ${call.turns}`);
  }
}

/**
 * Obtiene los últimos N registros de llamadas
 */
function getCallLogs(limit = 50) {
  const calls = readLogs();
  return calls.slice(0, limit);
}

/**
 * Obtiene estadísticas resumidas
 */
function getStats() {
  const calls = readLogs();
  const completed = calls.filter(c => c.status === 'completed');
  
  const totalDuration = completed.reduce((sum, c) => sum + (c.duration || 0), 0);
  const avgDuration = completed.length > 0 ? Math.round(totalDuration / completed.length) : 0;
  
  // Llamadas por idioma
  const byLanguage = {};
  calls.forEach(c => {
    byLanguage[c.language] = (byLanguage[c.language] || 0) + 1;
  });
  
  // Llamadas hoy
  const today = new Date().toISOString().split('T')[0];
  const todayCalls = calls.filter(c => c.startTime?.startsWith(today));
  
  return {
    total: calls.length,
    completed: completed.length,
    today: todayCalls.length,
    avgDuration: `${avgDuration}s`,
    byLanguage,
  };
}

// ── Helpers ─────────────────────────────────────────────────

function readLogs() {
  try {
    const data = fs.readFileSync(LOGS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function writeLogs(calls) {
  try {
    fs.writeFileSync(LOGS_FILE, JSON.stringify(calls, null, 2));
  } catch (error) {
    console.error('[Logger] Error escribiendo logs:', error.message);
  }
}

module.exports = {
  logCallStart,
  logTurn,
  logCallEnd,
  getCallLogs,
  getStats,
};
