// server.js
// ============================================================
// YER.AI - VOICE RECEPTIONIST
// ============================================================
// Recepcionista virtual de voz con IA para negocios locales.
// Stack: Twilio (llamadas) + Claude (IA) + ElevenLabs (voz)
//
// Desarrollado por Yer.AI - El Arenal, Mallorca
// ============================================================

require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middlewares ──────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: false })); // Twilio envía form-encoded

// Servir archivos de audio generados por ElevenLabs
app.use('/audio', express.static(path.join(__dirname, 'public/audio')));

// ── Logging de requests ──────────────────────────────────────
app.use((req, res, next) => {
  const skip = ['/audio', '/favicon'];
  if (!skip.some(p => req.path.startsWith(p))) {
    console.log(`[${new Date().toLocaleTimeString('es-ES')}] ${req.method} ${req.path}`);
  }
  next();
});

// ── Rutas principales ────────────────────────────────────────
const voiceRoutes = require('./routes/voice');
const adminRoutes = require('./routes/admin');

app.use('/voice', voiceRoutes);
app.use('/admin', adminRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    service: 'Yer.AI Voice Receptionist',
    version: '1.0.0',
    status: 'running',
    business: process.env.BUSINESS_NAME || 'Not configured',
    timestamp: new Date().toISOString(),
    endpoints: {
      voice_incoming:  'POST /voice/incoming  ← Twilio webhook (llamada entrante)',
      voice_gather:    'POST /voice/gather    ← Twilio webhook (respuesta usuario)',
      voice_status:    'POST /voice/status    ← Twilio webhook (estado llamada)',
      voice_test:      'GET  /voice/test      ← Health check de voz',
      admin_panel:     'GET  /admin           ← Panel de administración',
      admin_api:       'GET  /admin/api/stats ← Estadísticas JSON',
    },
  });
});

// ── Manejo de errores ────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Server] Error no capturado:', err.message);
  console.error(err.stack);
  
  // Si Twilio está esperando TwiML, responder con TwiML de error
  if (req.path.startsWith('/voice')) {
    const twilio = require('twilio');
    const twiml = new twilio.twiml.VoiceResponse();
    twiml.say({ language: 'es-ES' }, 'Lo sentimos, ha ocurrido un error. Por favor, inténtelo de nuevo.');
    twiml.hangup();
    res.type('text/xml').send(twiml.toString());
  } else {
    res.status(500).json({ error: 'Internal server error', message: err.message });
  }
});

// ── Arranque ─────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║         YER.AI - VOICE RECEPTIONIST v1.0             ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log(`\n🚀 Servidor arrancado en puerto ${PORT}`);
  console.log(`🏢 Negocio: ${process.env.BUSINESS_NAME || '⚠️  No configurado (revisar .env)'}`);
  console.log(`🌐 URL Base: ${process.env.BASE_URL || '⚠️  No configurada (necesaria para Twilio)'}`);
  console.log(`\n📌 Webhooks para configurar en Twilio:`);
  console.log(`   Llamada entrante: ${process.env.BASE_URL || 'http://localhost:' + PORT}/voice/incoming`);
  console.log(`   Status callback:  ${process.env.BASE_URL || 'http://localhost:' + PORT}/voice/status`);
  console.log(`\n🔑 APIs configuradas:`);
  console.log(`   Claude:      ${process.env.ANTHROPIC_API_KEY ? '✅ Configurado' : '❌ Falta ANTHROPIC_API_KEY'}`);
  console.log(`   ElevenLabs:  ${process.env.ELEVENLABS_API_KEY ? '✅ Configurado' : '❌ Falta ELEVENLABS_API_KEY'}`);
  console.log(`   Twilio:      ${process.env.TWILIO_ACCOUNT_SID ? '✅ Configurado' : '❌ Falta TWILIO_ACCOUNT_SID'}`);
  console.log(`\n🎛️  Panel admin: ${process.env.BASE_URL || 'http://localhost:' + PORT}/admin`);
  console.log('\n──────────────────────────────────────────────────────\n');
});

module.exports = app;
