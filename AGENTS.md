# AGENTS.md — Reglas de Desarrollo, Testing y CI/CD

Este documento define el flujo obligatorio para cualquier agente de IA que trabaje sobre este repositorio.

## 1. Flujo de Ramas, Pull Requests y Merge
1. **`main` es la rama principal y protegida por convención.** Después del push inicial, no hagas push directo de nuevas funcionalidades a `main`.
2. **Trabajá en ramas por grupo de cambios:** creá una rama descriptiva (`feat/...`, `fix/...`, `test/...`, `chore/...`) y commiteá cada avance de forma ordenada.
3. **Pull Request obligatorio (hecho por la IA):** al terminar un grupo de cambios, subí la rama (`git push -u origin <rama>`) y abrí un Pull Request hacia `main` (`gh pr create`).
4. **Merge (también hecho por la IA) solo con checks en verde:** está prohibido mergear a `main` hasta que los tests automáticos en la nube hayan finalizado y pasado sin errores (`gh pr checks <num> --watch`).

## 2. Testing en la Nube en Paralelo vs. Local
- **Cloud CI (`.github/workflows/ci-tests.yml`):** cada PR hacia `main` ejecuta en paralelo dos jobs independientes en GitHub Actions:
  - `backend-tests`: `pytest -v` sobre todo `backend/tests/`.
  - `frontend-tests`: `npm test` (`vitest run`) y `npm run build` (`tsc -b && vite build`).
- **Regla de velocidad local:** en local ejecutá únicamente tests rápidos o puntuales del área modificada; delegá las baterías completas y pesadas a la nube (GitHub Actions) para mantener el flujo ágil.
- **Paralelización:** siempre que lances suites o verificaciones independientes (backend y frontend), mantenelas paralelizadas.

## 3. Cobertura Obligatoria (Especialmente Backend)
- En el backend, cualquier falla puede romper el flujo completo (auth, stock, carrito, órdenes atómicas, pagos, admin). Por eso **toda nueva ruta, regla de negocio o fix debe incluir tests en `backend/tests/`**.
- **Load Test & Chaos Test (`backend/tests/test_load_and_chaos.py`)**: simular tráfico concurrente real + fallas/condiciones de carrera (oversell de stock, tokens inválidos, IDs inexistentes, payloads maliciosos). El backend debe soportar la carga **con 0 respuestas `5xx`**, sin stock negativo, y midiendo latencia **p50 / p90 / p95 / p99** (`p90 < 1000ms` en CI).
- En el frontend, las utilidades y lógica crítica deben tener tests en `frontend/src/**/*.test.ts(x)` y compilar sin errores con `npm run build`.
- No se mergea código sin cobertura ni con tests rotos.
