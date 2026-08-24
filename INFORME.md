# Informe Técnico — Tienda API

API REST para la gestión de productos con arquitectura por capas, frontend web integrado con modo oscuro y base de datos MongoDB en Docker.

---

## 1. Resumen del proyecto

**Tienda API** es un sistema full-stack que permite administrar productos (crear, listar, consultar por id y eliminar). El backend expone una API REST construida con **Node.js y Express**, el acceso a datos se realiza mediante el ORM **Prisma**, y la persistencia corre sobre **MongoDB** ejecutándose en un contenedor **Docker** configurado como *replica set*. El frontend es una aplicación web ligera (**HTML/CSS/JS vanilla**) servida por el mismo servidor Express, con soporte de **modo oscuro**.

| Aspecto | Detalle |
|---|---|
| Nombre | `tienda-api` v1.0.0 |
| Puerto | `3000` (configurable vía `.env`) |
| Base de datos | MongoDB 8.2 (`tienda_db`, colección `products`) |
| ORM | Prisma 6.19.3 |
| Runtime | Node.js (CommonJS) |

---

## 2. Stack tecnológico

### Backend
| Tecnología | Versión | Función |
|---|---|---|
| Node.js | LTS | Runtime de JavaScript del lado servidor |
| Express | 5.x | Framework HTTP: routing, middlewares, manejo de errores |
| Prisma | 6.19.3 | ORM: tipado seguro, cliente generado, sincronización de esquema |
| @prisma/client | 6.19.3 | Cliente de base de datos autogenerado desde `schema.prisma` |
| CORS | 2.x | Middleware para habilitar peticiones cruzadas |
| dotenv | 17.x | Carga variables de entorno desde `.env` |

### Base de datos
| Tecnología | Función |
|---|---|
| MongoDB (imagen oficial `mongo:latest`) | Base de datos NoSQL orientada a documentos BSON |
| Docker | Contenedorización de la base de datos |
| Replica Set `rs0` (nodo único) | Requisito de Prisma: habilita transacciones internas del driver |

### Frontend
| Tecnología | Función |
|---|---|
| HTML5 semántico | Estructura (form, tabla, `<dialog>`) |
| CSS3 con variables personalizadas | Sistema de temas claro/oscuro |
| JavaScript (ES6+, sin frameworks) | Consumo de la API con `fetch`, render dinámico |
| `express.static` | Servido de archivos estáticos desde `/public` |

### Herramientas de desarrollo
- **nodemon** — reinicio automático en desarrollo (`npm run dev`)
- **Prisma CLI** — `db push`, `generate`, `studio`

---

## 3. Arquitectura por capas

El proyecto sigue el patrón **Controller → Service → Repository**, separando responsabilidades:

```
proyecto_tienda/
├── prisma/
│   └── schema.prisma          # Definición del modelo Product (fuente de verdad)
├── public/                    # FRONTEND (servido por Express)
│   ├── index.html             # Estructura de la interfaz
│   ├── styles.css             # Temas claro/oscuro con variables CSS
│   └── app.js                 # Lógica: fetch a la API, render, tema
├── src/
│   ├── app.js                 # Punto de entrada: Express, middlewares, rutas
│   ├── config/
│   │   └── prisma.js          # Instancia única (singleton) de PrismaClient
│   ├── routes/
│   │   └── product.routes.js  # Define los endpoints HTTP
│   ├── controllers/
│   │   └── product.controller.js  # Recibe req/res, delega al servicio
│   ├── services/
│   │   └── product.service.js # Reglas de negocio y validaciones
│   └── repositories/
│       └── product.repository.js  # Acceso a datos vía Prisma
└── .env                       # DATABASE_URL, PORT, NODE_ENV (no versionado)
```

### Responsabilidad de cada capa

| Capa | Responsabilidad |
|---|---|
| **Ruta** | Mapear método+URL a una función del controlador |
| **Controlador** | Traducir HTTP: leer `req.body`/`req.params`, responder con código de estado JSON |
| **Servicio** | Validar datos, aplicar reglas de negocio, lanzar errores con estado (`AppError`) |
| **Repositorio** | Único punto de contacto con Prisma: CRUD puro, sin lógica |
| **Config** | Proveer una sola instancia de `PrismaClient` (evita fugas de conexiones) |

---

## 4. Modelo de datos

```prisma
model Product {
  id        String   @id @default(auto()) @map("_id") @db.ObjectId
  nombre    String
  precio    Float
  stock     Int      @default(0)
  categoria String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("products")
}
```

- El campo `id` se genera como **ObjectId de MongoDB** (24 caracteres hexadecimales) mapeado a `_id`.
- `@@map("products")` nombra la colección en plural.
- `createdAt`/`updatedAt` son administrados automáticamente por Prisma.

---

## 5. API REST — Endpoints

Base URL: `http://localhost:3000`

| Método | Ruta | Descripción | Éxito | Errores |
|---|---|---|---|---|
| `GET` | `/` | Frontend web | 200 (HTML) | — |
| `POST` | `/products` | Crear producto | **201** + producto creado | 400 validación |
| `GET` | `/products` | Listar todos | **200** + array | 500 |
| `GET` | `/products/:id` | Obtener uno | **200** + producto | 400 id inválido · 404 no existe |
| `DELETE` | `/products/:id` | Eliminar | **200** + confirmación | 400 id inválido · 404 no existe |

### Ejemplos

```bash
# Crear
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Laptop","precio":2500000,"stock":10,"categoria":"Tecnologia"}'

# Respuesta 201
{"id":"6a8bbf68...","nombre":"Laptop","precio":2500000,"stock":10,
 "categoria":"Tecnologia","createdAt":"...","updatedAt":"..."}

# Listar
curl http://localhost:3000/products            # 200 [ ... ]

# Obtener por id
curl http://localhost:3000/products/<id>        # 200 | 404 {"error":"No existe..."}

# Eliminar
curl -X DELETE http://localhost:3000/products/<id>
# 200 {"mensaje":"Producto eliminado correctamente","producto":{...}}
```

### Reglas de validación (capa servicio)

| Campo | Regla |
|---|---|
| `nombre` | Obligatorio, texto no vacío |
| `precio` | Obligatorio, numérico ≥ 0 |
| `stock` | Opcional (default 0), entero ≥ 0 |
| `categoria` | Obligatoria, texto no vacío |
| `:id` | Debe coincidir con formato ObjectId (24 hex) → si no, **400** |

### Manejo de errores

Los servicios lanzan `AppError(status, mensaje)`; el controlador lo reenvía con `next(error)` y un **middleware global de error** responde JSON uniforme. Errores no controlados → 500 genérico (el detalle solo va al log del servidor).

---

## 6. Flujo de una petición (ejemplo `GET /products`)

1. **Cliente** (navegador/curl) envía `GET http://localhost:3000/products`
2. **Express** pasa por middlewares (`cors`, `express.json`, `express.static`) y encuentra la ruta registrada
3. **Router** dirige a `controller.listar`
4. **Controlador** llama a `service.listarProductos()` dentro de `try/catch`
5. **Servicio** (sin reglas extra para listar) llama al repositorio
6. **Repositorio** ejecuta `prisma.product.findMany()`
7. **Prisma Client** traduce la consulta al protocolo de MongoDB contra el replica set `rs0`
8. Los documentos BSON se convierten a objetos JS y suben de vuelta por las capas
9. El **controlador** responde `res.status(200).json(productos)`
10. El **cliente** recibe el array JSON y el frontend lo renderiza en la tabla

---

## 7. Frontend

Interfaz de una sola página servida por el propio backend (mismo origen, sin problemas de CORS).

### Componentes
- **Formulario de creación** con validación en cliente que refleja las reglas del backend (muestra lista de errores).
- **Tabla de productos** con insignias de categoría y estados de stock (`Agotado` rojo / ≤5 amarillo / verde).
- **Modal nativo `<dialog>`** para el detalle completo (incluye fechas), alimentado por `GET /products/:id`.
- **Eliminación en dos pasos**: el botón se arma ("¿Seguro?") antes de borrar; se desarma al hacer clic fuera.
- **Panel de estadísticas**: total de productos, unidades y valor del inventario.
- **Notificaciones toast** para acciones y errores.

### Dark mode

Implementación sin dependencias, basada en tres piezas:

1. **Variables CSS**: `:root` define la paleta clara; `[data-theme="dark"]` la sobreescribe (fondos, textos, bordes, primarios). Todos los componentes usan `var(--...)`, incluidos estados de foco, badges y diálogos.
2. **Atributo en `<html>`**: un script inline en `<head>` decide el tema **antes del primer pintado** (evita parpadeo): primero lee `localStorage`, y si no hay preferencia guardada usa `prefers-color-scheme` del sistema operativo.
3. **Persistencia y toggle**: el botón 🌙/☀️ alterna el atributo `data-theme`, lo guarda en `localStorage` y actualiza su icono. La transición de colores está suavizada con `transition`.

---

## 8. Infraestructura de datos

La base de datos corre en Docker como **replica set de un nodo** (requisito del driver de Prisma para MongoDB):

```bash
docker run -d --name mongodb \
  -p 127.0.0.1:27017:27017 \
  -v mongo-data:/data/db \
  mongo:latest mongod --replSet rs0 --bind_ip_all
```

```bash
docker exec mongodb mongosh --quiet --eval \
  'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

`.env` correspondiente:

```env
DATABASE_URL="mongodb://localhost:27017/tienda_db?retryWrites=true&w=majority"
NODE_ENV="development"
PORT=3000
```

Notas:
- El puerto está publicado **solo en 127.0.0.1** (acceso local exclusivo).
- El volumen `mongo-data` conserva los datos entre reinicios del contenedor.
- Al ser Mongo, la sincronización de esquema se hace con `prisma db push` (no hay migraciones).

---

## 9. Cómo ejecutarlo

```bash
npm install            # instalar dependencias
npm run prisma:push    # sincronizar el schema con MongoDB
npm run prisma:generate# regenerar el cliente Prisma
npm run dev            # desarrollo con nodemon (o: npm start)
```

Luego abrir **http://localhost:3000** (frontend) o consumir la API directamente.

Scripts disponibles: `start`, `dev`, `prisma:push`, `prisma:generate`, `prisma:studio`.

---

## 10. Decisiones técnicas relevantes

| Decisión | Motivo |
|---|---|
| **Prisma 6 (no 7)** | La ruta de cliente para MongoDB de Prisma 7 no está soportada; la documentación incluida en el proyecto recomienda permanecer en 6.x con `prisma-client-js` |
| **Vanilla JS en el frontend** | Sin build tools ni dependencias: ideal para examen, servido por el mismo Express |
| **Replica set de un nodo** | Prisma exige transacciones de MongoDB (error P2031 en standalone); un nodo único replica ese entorno con coste mínimo |
| **Singleton de PrismaClient** | Evita crear múltiples pools de conexión por recarga de módulos |
| **Validación duplicada (cliente+servidor)** | UX inmediata en el navegador y protección real en la API (nunca confiar en el cliente) |
| **Puerto de Mongo en localhost** | Reduce superficie de ataque respecto a exponer el contenedor en todas las interfaces |
