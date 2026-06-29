# 🎙️ Yer.AI — Voice Receptionist

**Recepcionista virtual de voz con IA para negocios locales.**  
Atiende llamadas 24/7, habla en cualquier idioma, y puede gestionar reservas, dar información y guiar al cliente.

---

## 🏗️ Arquitectura

```
📞 Cliente llama al número de Twilio
         ↓
🔗 Twilio → POST /voice/incoming (este servidor)
         ↓
🎤 Twilio Gather: transcribe lo que dice el cliente (STT)
         ↓
🧠 Claude AI: genera respuesta natural y contextual
         ↓
🗣️ ElevenLabs: convierte el texto en audio natural (TTS)
         ↓
📢 Twilio reproduce el audio al cliente
         ↓
🔄 Loop: vuelve a escuchar hasta que cuelga
         ↓
📋 Log guardado para revisar en el panel /admin
```

---

## ⚡ Requisitos

- Node.js 18+
- Cuenta [Twilio](https://twilio.com) (gratis para empezar, ~1$/mes por número + minutos)
- Cuenta [Anthropic](https://console.anthropic.com) (Claude API)
- Cuenta [ElevenLabs](https://elevenlabs.io) (TTS - tiene plan gratuito con 10.000 caracteres/mes)
- Servidor público con HTTPS (Railway, Render, etc.)

---

## 🚀 Instalación rápida

### 1. Instalar dependencias

```bash
cd voice-receptionist
npm install
```

### 2. Configurar variables de entorno

```bash
cp .env.example .env
```

Edita `.env` con tus credenciales reales:

```env
# Twilio
TWILIO_ACCOUNT_SID=ACxxxxxxx...
TWILIO_AUTH_TOKEN=xxxxxxx...
TWILIO_PHONE_NUMBER=+34xxxxxxxxx

# Claude (Anthropic)
ANTHROPIC_API_KEY=sk-ant-xxxxxxx...

# ElevenLabs
ELEVENLABS_API_KEY=xxxxxxx...
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM   # Rachel (multilingual)

# Tu negocio
BUSINESS_NAME=Sa Terrassa Restaurant
BUSINESS_TYPE=restaurant
BUSINESS_ADDRESS=Carrer del Mar 12, El Arenal, Mallorca
BUSINESS_HOURS=Lunes a Domingo 12:00 - 23:00
BUSINESS_DESCRIPTION=Restaurante mediterráneo en primera línea de playa...
```

### 3. Probar sin teléfono (test de consola)

```bash
node scripts/test-agent.js
```

Esto abre un chat de consola para hablar con el agente y verificar que Claude responde correctamente antes de tocar Twilio.

### 4. Arrancar el servidor

```bash
npm run dev    # Desarrollo (con auto-reload)
npm start      # Producción
```

---

## 🌐 Despliegue en Railway

Railway es la forma más rápida de tener una URL pública HTTPS.

### Opción A: Desde GitHub (recomendado)

1. Sube el proyecto a un repo de GitHub
2. Ve a [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Selecciona el repo
4. Ve a **Variables** y añade todas las variables del `.env`
5. Railway te da una URL como `https://voice-receptionist-xxx.up.railway.app`
6. Copia esa URL en `BASE_URL` de las variables de Railway

### Opción B: Con Railway CLI

```bash
npm install -g @railway/cli
railway login
railway init
railway up
railway variables set ANTHROPIC_API_KEY=sk-ant-xxx...
# (repetir para cada variable)
```

---

## 📞 Configurar Twilio

Una vez el servidor esté en Railway con URL pública:

### Opción A: Script automático (más fácil)

```bash
node scripts/setup-twilio.js
```

### Opción B: Manual en la consola de Twilio

1. Ve a [console.twilio.com](https://console.twilio.com)
2. **Phone Numbers** → Tu número → Configurar
3. En **Voice & Fax**:
   - **A call comes in**: Webhook → `https://tu-url.railway.app/voice/incoming`
   - **Method**: POST
   - **Call status changes**: `https://tu-url.railway.app/voice/status`

---

## 🎤 Voces de ElevenLabs

Para cambiar la voz del agente:

1. Ve a [elevenlabs.io](https://elevenlabs.io) → Voice Library
2. Busca voces en español, inglés, etc.
3. Copia el Voice ID y ponlo en `ELEVENLABS_VOICE_ID`

**Recomendaciones para español/multilingual:**
- **Rachel** (`21m00Tcm4TlvDq8ikWAM`) - Femenina, muy natural, multilingual
- **Valentina** - Española, muy natural (búscala en la library)
- **Clonar tu propia voz**: En ElevenLabs puedes grabar 1 minuto de audio y clonar la voz de cualquier persona (ideal para que el agente suene como la recepcionista real del negocio)

---

## 🎛️ Panel de Administración

Accede en: `https://tu-url.railway.app/admin`

- **Usuario**: admin
- **Contraseña**: la que tengas en `ADMIN_PASSWORD` (por defecto: `yerai2024`)

El panel muestra:
- 📊 Estadísticas en tiempo real
- 📞 Llamadas activas ahora mismo
- 📋 Historial de todas las llamadas
- 🌍 Desglose por idioma
- 📝 Transcript completo de cada llamada

---

## 🏢 Tipos de negocio soportados

Cambia `BUSINESS_TYPE` en `.env` para adaptar el comportamiento del agente:

| Valor | Negocio | Capacidades |
|-------|---------|------------|
| `restaurant` | Restaurante | Reservas de mesa, menú, especialidades |
| `hotel` | Hotel | Info habitaciones, precios, check-in/out |
| `clinic` | Clínica/Médico | Gestión de citas, especialidades |
| `rent-a-car` | Alquiler de coches | Disponibilidad, precios, requisitos |
| `default` | Cualquier negocio | Info general y toma de mensajes |

---

## 🌍 Idiomas

El agente detecta automáticamente el idioma del cliente y responde en el mismo idioma.

**Funciona sin configuración extra para:**
- 🇪🇸 Español
- 🇬🇧 Inglés
- 🇩🇪 Alemán
- 🇫🇷 Francés
- 🇮🇹 Italiano
- Y más (Claude habla ~80 idiomas)

El modelo `eleven_multilingual_v2` de ElevenLabs mantiene la misma voz en todos los idiomas.

---

## 💰 Costes estimados por cliente

| Servicio | Plan | Coste/mes | Incluye |
|---------|------|----------|---------|
| Twilio | Pay as you go | ~15-30€ | Número (~1€) + ~200 min llamadas |
| Claude API | API | ~5-15€ | ~500-1500 conversaciones |
| ElevenLabs | Creator | 22$/mes | 100.000 caracteres/mes |
| Railway | Hobby | 5$/mes | Servidor 24/7 |
| **TOTAL** | | **~50-70€/mes** | |

**Margen sugerido por cliente: 149-299€/mes** → beneficio limpio 80-250€/mes por cliente.

---

## 📁 Estructura del proyecto

```
voice-receptionist/
├── server.js              ← Entrada principal (Express)
├── package.json
├── .env.example           ← Template de variables de entorno
├── railway.json           ← Config despliegue Railway
│
├── config/
│   └── agent.js           ← Personalidad y prompts del agente
│
├── routes/
│   ├── voice.js           ← Webhooks de Twilio (llamadas)
│   └── admin.js           ← Panel de administración
│
├── services/
│   ├── claude.js          ← Servicio de IA (Anthropic)
│   ├── elevenlabs.js      ← Servicio TTS (voz natural)
│   └── callLogger.js      ← Registro de llamadas
│
├── scripts/
│   ├── setup-twilio.js    ← Configura webhooks de Twilio
│   └── test-agent.js      ← Prueba el agente en consola
│
├── public/
│   └── audio/             ← Audio generado (temporal)
│
└── logs/
    └── calls.json         ← Historial de llamadas
```

---

## 🔧 Solución de problemas

**El agente no responde:**
- Verifica que `BASE_URL` apunta correctamente a tu servidor público
- Comprueba que el servidor está corriendo con `curl https://tu-url.railway.app/`
- Ejecuta `node scripts/test-agent.js` para verificar que Claude funciona

**La voz suena robótica:**
- Verifica que `ELEVENLABS_API_KEY` es correcta
- Si ElevenLabs falla, el sistema hace fallback automático a la voz de Twilio (Polly)

**Twilio no llama al webhook:**
- Verifica la URL en la consola de Twilio
- La URL debe ser HTTPS (Railway la provee automáticamente)
- Ejecuta `node scripts/setup-twilio.js` para reconfigurar

**No reconoce bien el habla:**
- El idioma por defecto es español (`es-ES`)
- Para turistas alemanes, el primer turno puede ser impreciso
- Claude corregirá y adaptará el idioma en el siguiente turno

---

## 📞 Soporte

Desarrollado por **Yer.AI** - El Arenal, Mallorca  
Para soporte técnico o contratar el servicio: yer.ai@correo.com

---

*Versión 1.0.0 - Abril 2026*
