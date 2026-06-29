#!/usr/bin/env node
// scripts/setup-twilio.js
// ============================================================
// YER.AI - Script de configuración automática de Twilio
// ============================================================
// Configura automáticamente los webhooks del número de Twilio
// para apuntar a este servidor.
//
// Uso: node scripts/setup-twilio.js
// ============================================================

require('dotenv').config();

const twilio = require('twilio');

async function setupTwilio() {
  console.log('\n🔧 Configurando Twilio...\n');
  
  // Verificar variables necesarias
  const required = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER', 'BASE_URL'];
  const missing = required.filter(v => !process.env[v]);
  
  if (missing.length > 0) {
    console.error('❌ Faltan variables de entorno:');
    missing.forEach(v => console.error(`   - ${v}`));
    console.error('\nRevisa tu archivo .env');
    process.exit(1);
  }
  
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  const baseUrl = process.env.BASE_URL.replace(/\/$/, ''); // Quitar trailing slash
  const phoneNumber = process.env.TWILIO_PHONE_NUMBER;
  
  try {
    // Buscar el número de teléfono en Twilio
    console.log(`📞 Buscando número: ${phoneNumber}`);
    
    const numbers = await client.incomingPhoneNumbers.list({ phoneNumber });
    
    if (numbers.length === 0) {
      console.error(`❌ No se encontró el número ${phoneNumber} en tu cuenta de Twilio`);
      console.error('   Verifica que el número existe en https://console.twilio.com');
      process.exit(1);
    }
    
    const number = numbers[0];
    console.log(`✅ Número encontrado: ${number.phoneNumber} (SID: ${number.sid})`);
    
    // Configurar webhooks
    const voiceUrl = `${baseUrl}/voice/incoming`;
    const statusUrl = `${baseUrl}/voice/status`;
    
    console.log(`\n🔗 Configurando webhooks:`);
    console.log(`   Voice URL: ${voiceUrl}`);
    console.log(`   Status URL: ${statusUrl}`);
    
    await client.incomingPhoneNumbers(number.sid).update({
      voiceUrl: voiceUrl,
      voiceMethod: 'POST',
      statusCallback: statusUrl,
      statusCallbackMethod: 'POST',
    });
    
    console.log('\n✅ ¡Twilio configurado correctamente!\n');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║  El número ya está listo para recibir llamadas   ║');
    console.log('╚══════════════════════════════════════════════════╝\n');
    console.log(`📱 Número: ${phoneNumber}`);
    console.log(`🌐 Servidor: ${baseUrl}`);
    console.log(`🎛️  Admin: ${baseUrl}/admin\n`);
    
  } catch (error) {
    console.error('❌ Error configurando Twilio:', error.message);
    
    if (error.code === 20003) {
      console.error('   Credenciales de Twilio incorrectas. Revisa TWILIO_ACCOUNT_SID y TWILIO_AUTH_TOKEN');
    }
    
    process.exit(1);
  }
}

setupTwilio();
