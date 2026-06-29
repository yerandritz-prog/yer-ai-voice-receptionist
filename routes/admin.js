// routes/admin.js
// ============================================================
// YER.AI - Panel de administración
// ============================================================
// Endpoints para ver logs de llamadas, estadísticas y
// configuración. Accesible en /admin

const express = require('express');
const router = express.Router();
const callLogger = require('../services/callLogger');
const claudeService = require('../services/claude');

// Autenticación básica para el panel de admin
function basicAuth(req, res, next) {
  const adminPassword = process.env.ADMIN_PASSWORD || 'yerai2024';
  
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Basic ')) {
    res.set('WWW-Authenticate', 'Basic realm="Yer.AI Admin"');
    return res.status(401).send('Acceso no autorizado');
  }
  
  const credentials = Buffer.from(auth.split(' ')[1], 'base64').toString().split(':');
  const password = credentials[1];
  
  if (password !== adminPassword) {
    return res.status(403).send('Contraseña incorrecta');
  }
  
  next();
}

// Panel principal (HTML)
router.get('/', basicAuth, (req, res) => {
  const stats = callLogger.getStats();
  const calls = callLogger.getCallLogs(20);
  const activeSessions = claudeService.getActiveSessionsStats();
  
  const flagEmoji = { es: '🇪🇸', en: '🇬🇧', de: '🇩🇪', fr: '🇫🇷', it: '🇮🇹', unknown: '🌐' };
  
  const callRows = calls.map(call => {
    const flag = flagEmoji[call.language] || '🌐';
    const status = call.status === 'completed' ? '✅' : call.status === 'in-progress' ? '🔴 EN CURSO' : '⚠️';
    const duration = call.duration ? `${call.duration}s` : '-';
    const time = call.startTime ? new Date(call.startTime).toLocaleString('es-ES') : '-';
    
    return `
      <tr>
        <td>${time}</td>
        <td>${call.caller}</td>
        <td>${flag} ${call.language.toUpperCase()}</td>
        <td>${call.turns} turnos</td>
        <td>${duration}</td>
        <td>${status}</td>
        <td>
          <a href="/admin/call/${call.callSid}" style="color:#7c3aed">Ver transcript</a>
        </td>
      </tr>`;
  }).join('');
  
  const activeCallsHtml = activeSessions.sessions.length > 0
    ? activeSessions.sessions.map(s => `<span class="badge active">📞 ${s.caller} (${s.duration}s)</span>`).join(' ')
    : '<span style="color:#666">Sin llamadas activas</span>';
  
  res.send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Yer.AI - Recepcionista Admin</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8f7ff; color: #1a1a2e; }
    header { background: linear-gradient(135deg, #7c3aed, #4f46e5); color: white; padding: 20px 30px; display: flex; align-items: center; gap: 15px; }
    header h1 { font-size: 22px; font-weight: 700; }
    header span { font-size: 13px; opacity: 0.8; }
    .container { max-width: 1100px; margin: 30px auto; padding: 0 20px; }
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px; margin-bottom: 30px; }
    .stat-card { background: white; border-radius: 12px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); border-left: 4px solid #7c3aed; }
    .stat-card .value { font-size: 32px; font-weight: 700; color: #7c3aed; }
    .stat-card .label { font-size: 13px; color: #666; margin-top: 4px; }
    .card { background: white; border-radius: 12px; padding: 25px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin-bottom: 20px; }
    .card h2 { font-size: 16px; font-weight: 600; margin-bottom: 15px; color: #4f46e5; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; padding: 10px 12px; background: #f3f0ff; color: #4f46e5; font-weight: 600; border-radius: 6px; }
    td { padding: 12px 12px; border-bottom: 1px solid #f0f0f0; }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: #faf9ff; }
    .badge { background: #ffe0e0; color: #c00; padding: 4px 10px; border-radius: 20px; font-size: 12px; }
    .badge.active { background: #ffe0e0; animation: pulse 1s infinite; }
    a { color: #7c3aed; text-decoration: none; }
    a:hover { text-decoration: underline; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.6} }
    .refresh { font-size: 12px; color: #999; }
  </style>
  <meta http-equiv="refresh" content="30">
</head>
<body>
<header>
  <div style="font-size:32px">🎙️</div>
  <div>
    <h1>Yer.AI — Recepcionista de Voz</h1>
    <span>${process.env.BUSINESS_NAME || 'Panel de Administración'} · Actualiza cada 30s</span>
  </div>
</header>

<div class="container">
  
  <!-- Stats -->
  <div class="stats-grid">
    <div class="stat-card">
      <div class="value">${stats.total}</div>
      <div class="label">Total llamadas</div>
    </div>
    <div class="stat-card">
      <div class="value">${stats.today}</div>
      <div class="label">Llamadas hoy</div>
    </div>
    <div class="stat-card">
      <div class="value">${stats.avgDuration}</div>
      <div class="label">Duración media</div>
    </div>
    <div class="stat-card">
      <div class="value">${activeSessions.activeCalls}</div>
      <div class="label">En curso ahora</div>
    </div>
  </div>

  <!-- Llamadas activas -->
  <div class="card">
    <h2>📞 Llamadas activas ahora mismo</h2>
    <p>${activeCallsHtml}</p>
  </div>

  <!-- Historial -->
  <div class="card">
    <h2>📋 Historial de llamadas recientes</h2>
    ${calls.length > 0 ? `
    <table>
      <thead>
        <tr>
          <th>Fecha y hora</th>
          <th>Número</th>
          <th>Idioma</th>
          <th>Conversación</th>
          <th>Duración</th>
          <th>Estado</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>${callRows}</tbody>
    </table>` : '<p style="color:#999;text-align:center;padding:20px">No hay llamadas registradas todavía</p>'}
  </div>

  <!-- Idiomas -->
  ${Object.keys(stats.byLanguage).length > 0 ? `
  <div class="card">
    <h2>🌍 Llamadas por idioma</h2>
    ${Object.entries(stats.byLanguage).map(([lang, count]) => 
      `<span style="margin-right:15px">${flagEmoji[lang] || '🌐'} <strong>${lang.toUpperCase()}</strong>: ${count}</span>`
    ).join('')}
  </div>` : ''}

</div>
</body>
</html>`);
});

// API: Ver transcript de una llamada específica
router.get('/call/:callSid', basicAuth, (req, res) => {
  const calls = callLogger.getCallLogs(500);
  const call = calls.find(c => c.callSid === req.params.callSid);
  
  if (!call) {
    return res.status(404).send('Llamada no encontrada');
  }
  
  const transcriptHtml = call.transcript.map(t => `
    <div style="margin-bottom:15px">
      <div style="color:#666;font-size:12px">Turno ${t.turn}</div>
      <div style="background:#f3f0ff;border-radius:8px;padding:10px 15px;margin:4px 0">
        <strong>👤 Cliente:</strong> ${t.user}
      </div>
      <div style="background:#e8f5e9;border-radius:8px;padding:10px 15px;margin:4px 0">
        <strong>🤖 Sofia:</strong> ${t.agent}
      </div>
    </div>`).join('');
  
  res.send(`<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Transcript - ${call.callSid}</title>
<style>body{font-family:sans-serif;max-width:700px;margin:30px auto;padding:0 20px;color:#333}
h1{color:#7c3aed}a{color:#7c3aed}</style></head>
<body>
<a href="/admin">← Volver al panel</a>
<h1>📞 Transcript de llamada</h1>
<p><strong>Número:</strong> ${call.caller}</p>
<p><strong>Fecha:</strong> ${new Date(call.startTime).toLocaleString('es-ES')}</p>
<p><strong>Duración:</strong> ${call.duration}s | <strong>Turnos:</strong> ${call.turns} | <strong>Idioma:</strong> ${call.language}</p>
<hr style="margin:20px 0">
${transcriptHtml || '<p>Sin transcript</p>'}
</body></html>`);
});

// API: Stats en JSON
router.get('/api/stats', basicAuth, (req, res) => {
  res.json({
    stats: callLogger.getStats(),
    activeSessions: claudeService.getActiveSessionsStats(),
    calls: callLogger.getCallLogs(10),
  });
});

module.exports = router;
