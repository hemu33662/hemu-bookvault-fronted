# Stage 1: Build the Angular application
FROM node:18-alpine AS build

# Update Alpine packages to patch CVEs (e.g. curl, busybox, libxml2, etc.)
RUN apk update && apk upgrade --no-cache

WORKDIR /app

# Copy dependency files and install them
COPY package*.json ./
RUN npm ci

# Copy the rest of the application source code
COPY . .

# Build the application in production mode
RUN npm run build -- --configuration=production

# Stage 2: Serve the application using Nginx
FROM nginx:alpine

# Update Alpine packages and purge unused/vulnerable packages (curl, libcurl, libxml2, etc.) to fix CVEs
RUN apk update && apk upgrade --no-cache && \
    apk del --no-cache curl libcurl nginx-module-xslt nginx-module-njs

# Copy the build output to Nginx's default public directory
# (Using the build output directory 'dist/bookvault-app')
COPY --from=build /app/dist/bookvault-app /usr/share/nginx/html

# Copy a custom Nginx configuration to support Angular routing
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
