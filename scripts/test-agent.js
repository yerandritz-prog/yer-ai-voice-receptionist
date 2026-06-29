#!/usr/bin/env node
// scripts/test-agent.js
// ============================================================
// YER.AI - Test del agente por consola (sin llamada real)
// ============================================================
// Simula una conversación con el agente para probar
// que Claude y las APIs responden correctamente.
//
// Uso: node scripts/test-agent.js
// ============================================================

require('dotenv').config();

const readline = require('readline');
const claudeService = require('../services/claude');

const TEST_CALL_SID = 'TEST_' + Date.now();

async function runTest() {
  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║    YER.AI VOICE RECEPTIONIST - TEST DE CONSOLA       ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log(`\n🏢 Negocio: ${process.env.BUSINESS_NAME || 'No configurado'}`);
  console.log('💬 Simula una conversación con el agente');
  console.log('   Escribe "exit" para salir\n');
  
  // Verificar API key
  if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY === 'sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx') {
    console.error('❌ ANTHROPIC_API_KEY no configurada en .env');
    process.exit(1);
  }
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  // Crear sesión de prueba
  claudeService.createSession(TEST_CALL_SID, {
    callerNumber: '+34612345678',
    callerCity: 'Palma de Mallorca',
  });
  
  console.log('─────────────────────────────────────────────────────');
  console.log('🤖 Sofia: Buenos días, bienvenido. ¿En qué puedo ayudarle?');
  console.log('─────────────────────────────────────────────────────\n');
  
  function askQuestion() {
    rl.question('👤 Tú: ', async (input) => {
      if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'q') {
        console.log('\n✅ Test finalizado');
        claudeService.destroySession(TEST_CALL_SID);
        rl.close();
        process.exit(0);
      }
      
      if (!input.trim()) {
        return askQuestion();
      }
      
      try {
        process.stdout.write('\n⏳ Generando respuesta...');
        const startTime = Date.now();
        
        const { text, language } = await claudeService.generateResponse(
          TEST_CALL_SID,
          input,
          { callerNumber: '+34612345678' }
        );
        
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        
        process.stdout.write('\r                          \r'); // Limpiar spinner
        console.log(`\n🤖 Sofia [${language.toUpperCase()} | ${elapsed}s]: ${text}`);
        console.log('─────────────────────────────────────────────────────\n');
        
      } catch (error) {
        console.error('\n❌ Error:', error.message);
        
        if (error.message.includes('API key')) {
          console.error('   Revisa ANTHROPIC_API_KEY en tu archivo .env');
          process.exit(1);
        }
      }
      
      askQuestion();
    });
  }
  
  askQuestion();
}

runTest();
