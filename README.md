# 🎙️ AI Voice Receptionist

> Recepcionista de voz con inteligencia artificial para negocios — atiende llamadas telefónicas 24/7, detecta el idioma del cliente y responde con voz natural generada por IA.

## 🎯 Estado del proyecto

Prototipo funcional. Integración telefónica en configuración final.

## ✨ Funcionalidades

- Detección automática de idioma: español, inglés y alemán
- Voz natural generada con ElevenLabs (calidad humana)
- Prompts configurables por tipo de negocio (restaurante, hotel, náutica, clínica)
- Registro completo de llamadas con transcripción
- Panel de administración para configurar respuestas y ver historial
- Desplegable en Railway con webhook Twilio

## 🏗️ Stack técnico

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Twilio](https://img.shields.io/badge/Twilio-F22F46?style=flat-square&logo=twilio&logoColor=white)
![ElevenLabs](https://img.shields.io/badge/ElevenLabs-000000?style=flat-square)
![Claude API](https://img.shields.io/badge/Claude_API-D97706?style=flat-square)
![Railway](https://img.shields.io/badge/Railway-0B0D0E?style=flat-square&logo=railway&logoColor=white)

## 🚀 Deploy rápido

```bash
git clone https://github.com/Yerandritz-Prog/yer-ai-voice-receptionist
cd yer-ai-voice-receptionist
cp .env.example .env
npm install
npm start
```

Variables necesarias en `.env`:

```
ANTHROPIC_API_KEY=your_key_here
TWILIO_ACCOUNT_SID=your_sid_here
TWILIO_AUTH_TOKEN=your_token_here
ELEVENLABS_API_KEY=your_key_here
PORT=3000
```

## 📐 Arquitectura

```
Llamada entrante → Twilio → Express webhook
                                  ↓
                            Claude API (respuesta)
                                  ↓
                          ElevenLabs (voz sintética)
                                  ↓
                         Twilio (reproduce audio)
                                  ↓
                        SQLite (log de llamada)
```

## 📬 Contacto

Yeray Andritz — Yer.AI · yeray@yer.ai · [yer.ai](https://yer.ai/) · El Arenal, Mallorca 🌊

¿Tu negocio pierde llamadas fuera de horario? Este sistema las atiende todas.