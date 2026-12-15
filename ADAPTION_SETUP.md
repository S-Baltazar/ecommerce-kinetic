# Guía de Configuración: Adaption Labs AI (`adaptionlabs.ai`)

Este proyecto utiliza una arquitectura de IA en **dos niveles** + **RAG** + **MCP** + **Guardrails**, diseñada para conectarse a **Adaption Labs** (`https://api.prod.adaptionlabs.ai/api/v1`) usando su API compatible con OpenAI.

## 1. Cómo generar tu API Key en Adaption Labs
1. Ingresá a [https://adaptionlabs.ai/](https://adaptionlabs.ai/) e iniciá sesión en tu cuenta (donde tenés tus créditos).
2. Andá a **Settings / API Keys** (`https://adaptionlabs.ai/app/settings`).
3. Creá una nueva API Key (formato `pt_live_...`).
4. Agregala en `backend/.env` (y en las Environment Variables de Vercel/tu deploy):

```env
ADAPTION_API_KEY=pt_live_tu_api_key_aqui
ADAPTION_BASE_URL=https://api.prod.adaptionlabs.ai/api/v1
ADAPTION_FRONTDESK_MODEL=glm-5.3-flash
ADAPTION_PLANNER_MODEL=qwen3.5-397b
```

## 2. Qué APIs y Modelos de Adaption Labs usar para cada rol

| Capa del Sistema | Rol | Modelo Sugerido en Adaption | Por qué este modelo / API |
| :--- | :--- | :--- | :--- |
| **Frontdesk AI ("Modelo Bobo")** | Guardrail rápido, saludo, FAQ simple y router de intención | `glm-5.3-flash` (o `deepseek-v4-flash` / `gemma-4-26b-a4b-it`) | Latencia mínima y costo muy bajo en créditos. Filtra spam/inyecciones, responde saludos/envíos/pagos al instante y solo escala al Planner cuando hace falta pensar o usar herramientas. |
| **Backend Planner & Tool Caller** | Razonamiento multi-paso, Tool Calling, armado de cotizaciones y síntesis RAG | `qwen3.5-397b` (o `glm-5.2`) | Excelente precisión en `tools` / `tool_calls` (OpenAI-compatible `POST /api/v1/chat/completions` o `/api/v1/responses`), planificación de múltiples pasos y redacción técnica en español. |
| **MCP Server propio (`/mcp`)** | Exponer catálogo, RAG de manuales, compatibilidad y cotizaciones vía JSON-RPC 2.0 | `POST /mcp` (Streamable HTTP) | Cualquier cliente MCP (Adaption Stacks, Claude Code, OpenCode, Cursor) puede conectarse a tu tienda usando MCP estándar, y el Planner interno también invoca las mismas tools. |
| **Opcional: Adaption Stacks + `file_search`** | Subir manuales PDF/Markdown a Datasets de Adaption | `stack:<slug>` vía `/api/v1/responses` | Si más adelante querés escalar a cientos de PDFs de fabricantes, podés subirlos a `/api/v1/datasets` en Adaption y habilitar `file_search` en un Stack. Hoy ya incluimos un motor RAG local instantáneo sobre `backend/app/data/technical_manuals.json`. |

## 3. Cómo funciona el flujo completo
1. **Guardrail de Entrada:** Valida profanidad, prompt injection, jailbreaks y payloads maliciosos antes de gastar tokens.
2. **Frontdesk ("Modelo Bobo"):** Clasifica si la consulta es simple (saludo, medios de pago, envíos) o compleja (búsqueda técnica, recomendación, cotización, compatibilidad).
3. **Planner AI + Tool Calling:** Si requiere acción, planifica y ejecuta herramientas (`search_products`, `search_technical_manuals`, `check_pc_compatibility`, `create_quote`, `get_store_policies`) en un loop de hasta 4 pasos.
4. **RAG de Manuales Técnicos:** Busca especificaciones reales (TDP, conectores PCIe, VRM, slots M.2, flujo de aire, baterías, MUX switch, etc.) y cita las fuentes en la respuesta.
5. **Guardrail de Salida:** Verifica que la respuesta no filtre secretos ni invente precios fuera del catálogo.
6. **Fallback Automático:** Si `ADAPTION_API_KEY` no está configurada (por ejemplo en CI o desarrollo offline), el sistema usa un planificador determinístico local con las mismas herramientas RAG y MCP para que el chat nunca se rompa.
