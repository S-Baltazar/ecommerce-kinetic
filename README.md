# E-Commerce Full Stack (FastAPI + PostgreSQL 16 + React + Vite)

Proyecto E-Commerce Full Stack con autenticación JWT, catálogo filtrable, carrito sincronizado, checkout atómico en PostgreSQL y panel de administración.

## Estructura del repositorio

```text
ecommerce-fullstack/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── dependencies.py
│   │   ├── security.py
│   │   ├── seed.py
│   │   ├── models/
│   │   ├── schemas/
│   │   └── routers/
│   ├── alembic/
│   ├── tests/
│   ├── requirements.txt
│   └── .env
└── frontend/
    ├── src/
    │   ├── api/
    │   ├── context/
    │   ├── components/
    │   ├── pages/
    │   ├── App.tsx
    │   └── main.tsx
    └── package.json
```

## Requisitos previos

- Docker y Docker Compose
- Python 3.11+
- Node.js 20+ y npm

## 1. Levantar PostgreSQL con Docker

Desde la raíz `ecommerce-fullstack/`:

```bash
docker compose up -d
```

Esto inicia `postgres:16-alpine` en `localhost:5432` con la base `ecommerce` (`admin` / `password123`).

## 2. Configurar y migrar el Backend

```bash
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# Linux / macOS:
# source venv/bin/activate

pip install -r requirements.txt
```

Ejecutar las migraciones de Alembic y cargar los datos iniciales (`seed.py`):

```bash
alembic upgrade head
python -m app.seed
```

Credenciales demo creadas por `seed.py`:
- **Admin:** `admin@tienda.com` / `Admin1234!`
- **Productos iniciales:** 10 periféricos y accesorios tech.

## 3. Pruebas automatizadas y Flujo de Trabajo (PR + CI en la nube)

### Reglas de ramas, PR y Merge
- **`main`** es la rama principal y estable. Después del push inicial, **todo avance nuevo se commitea en una rama de trabajo** (`feat/...`, `fix/...`, `chore/...`).
- Al completar un grupo de cambios, **la IA crea un Pull Request hacia `main`** (`gh pr create`).
- Cada PR dispara automáticamente en la nube (`.github/workflows/ci-tests.yml`) los tests de **Backend (`pytest`)** y **Frontend (`vitest` + `tsc -b` + `vite build`) en paralelo**.
- **En local solo se ejecutan verificaciones rápidas**; las baterías completas corren en GitHub Actions en la nube.
- **La IA solo puede hacer merge del PR a `main` cuando todos los checks en la nube hayan pasado en verde.** Esto evita que errores rompan `main` y elimina la necesidad de revisión manual constante por parte de un humano.

### Comandos de prueba
- **Backend (`pytest`, incluyendo Load & Chaos Test con medición de `p90`)**:
  ```bash
  cd backend
  pytest -v
  ```
- **Frontend (`vitest`)**:
  ```bash
  cd frontend
  npm test
  ```

Ver también [AGENTS.md](./AGENTS.md) para las reglas operativas de la IA sobre tests, PRs y merges.

## 4. Arrancar Backend y Frontend

### Backend (FastAPI en `http://localhost:8000`)

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

Documentación interactiva Swagger disponible en `http://localhost:8000/docs`.

### Frontend (React + Vite en `http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Para generar el build de producción:

```bash
cd frontend
npm run build
```
