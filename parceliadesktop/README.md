# Parcelia Desktop (Electron)

Aplicación de escritorio instalable para Windows que conteneriza el sistema web **Parcelia TerraCloud** (`https://terracloud.stockgenius-sotecpro.com/`).

## Características
- **Instalador Windows (NSIS)**: Genera `Parcelia-Installer-1.0.0.exe` con accesos directos en Escritorio y Menú Inicio.
- **Sesión persistente**: Conserva cookies y sesión iniciada mediante partición `persist:parcelia`.
- **Instancia única**: Evita ventanas duplicadas al abrir nuevamente el acceso directo.
- **Pantalla de carga y modo sin conexión**: Incluye `splash.html` durante la conexión inicial y `offline.html` con botón de reintento si falla la red.
- **Manejo de enlaces e impresiones**: Abre enlaces externos (`wa.me`, `tel:`, `mailto:`) en el navegador/app del sistema y permite imprimir reportes (`Ctrl+P`).

## Comandos

```bash
# Instalar dependencias
npm install

# Ejecutar en modo escritorio (producción)
npm start

# Ejecutar con DevTools abiertos
npm run dev

# Generar instalador Windows (.exe)
npm run build:installer

# Generar versión portable (.exe)
npm run build:portable
```

