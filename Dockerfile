# ==========================================
# 1. Etapa de Compilación (Builder)
# ==========================================
FROM node:22-alpine AS builder

WORKDIR /app

# Instalar pnpm según la versión del package.json
RUN npm install -g pnpm@11.24.0

# Copiar manifiestos de dependencias
COPY package.json pnpm-lock.yaml ./

# Instalar dependencias exactas
RUN pnpm install --frozen-lockfile

# Copiar código fuente y archivos de configuración
COPY . .

# Compilar aplicación para producción
RUN pnpm run build

# ==========================================
# 2. Etapa de Producción (Nginx)
# ==========================================
FROM nginx:1.27-alpine AS runner

# Direccion del backend (se sustituye en la plantilla de nginx al arrancar)
ENV BACKEND_URL="http://backend:4000"

# Copiar aplicación compilada
COPY --from=builder /app/dist /usr/share/nginx/html

# Copiar configuración como plantilla
COPY nginx.conf /etc/nginx/templates/default.conf.template

# Filtro de envsubst y DNS del contenedor (nginx ignora el script si no es ejecutable)
COPY docker/16-mibebe-env.envsh /docker-entrypoint.d/16-mibebe-env.envsh
RUN chmod +x /docker-entrypoint.d/16-mibebe-env.envsh

# Exponer HTTP
EXPOSE 80

# Iniciar Nginx
CMD ["nginx", "-g", "daemon off;"]
