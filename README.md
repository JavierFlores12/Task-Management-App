# TaskApp - Gestión de Tareas Segura

Una aplicación web moderna para la gestión de tareas con funcionalidades avanzadas de seguridad implementadas.

## 🚀 Características

### Funcionalidades Principales
- ✅ **Gestión de Tareas**: Crear, editar, eliminar y marcar tareas como completadas
- 📅 **Fechas de Vencimiento**: Asignar fechas límite a las tareas
- 🎯 **Prioridades**: Clasificar tareas por prioridad (Alta, Media, Baja)
- 🔍 **Filtros**: Filtrar tareas por estado (Todas, Pendientes, Completadas)
- 📊 **Estadísticas**: Visualizar progreso y porcentaje de completitud
- 💾 **Persistencia**: Almacenamiento local automático
- 📤 **Exportar/Importar**: Funcionalidad de backup en formato JSON
- 🔄 **Sincronización**: Actualización automática entre pestañas

### Características de Seguridad
- 🛡️ **Validación de Entrada**: Sanitización completa contra XSS
- 🔒 **Content Security Policy (CSP)**: Protección contra inyección de código
- 🚦 **Rate Limiting**: Prevención de ataques de denegación de servicio
- 📝 **Logging de Seguridad**: Registro detallado de eventos críticos
- 🔍 **Validación de Archivos**: Detección de contenido malicioso en importaciones
- 💾 **Gestión Segura de Almacenamiento**: Límites y manejo de errores de cuota

## 🛠️ Tecnologías Utilizadas

- **Frontend**: Vue.js 3, HTML5, CSS3
- **Iconos**: Font Awesome 6
- **Almacenamiento**: localStorage API
- **Seguridad**: CSP, Sanitización de datos, Rate limiting

## 📦 Instalación

1. Clona el repositorio:
```bash
git clone https://github.com/tu-usuario/taskapp.git
cd taskapp
```

2. Abre `index.html` en tu navegador web preferido o sirve los archivos desde un servidor HTTP local.

### Servidor Local (Opcional)

```bash
# Con Python
python -m http.server 8080

# Con Node.js
npx http-server -p 8080

# Con PHP
php -S localhost:8080
```

Luego visita `http://localhost:8080` en tu navegador.

## 🎯 Uso

### Gestión Básica de Tareas
1. **Agregar Tarea**: Escribe el título en el campo de entrada y presiona Enter o haz clic en el botón "+"
2. **Editar Tarea**: Haz doble clic en una tarea para editarla
3. **Completar Tarea**: Marca la casilla de verificación
4. **Eliminar Tarea**: Haz clic en el icono de papelera

### Funciones Avanzadas
- **Filtrar**: Usa los botones de filtro para ver tareas específicas
- **Exportar**: Haz clic en "Exportar Tareas" para descargar un backup
- **Importar**: Usa "Importar Tareas" para cargar un archivo de backup
- **Limpiar**: "Borrar Todas" elimina todas las tareas (requiere confirmación)

## 🔒 Características de Seguridad

### Validación de Entrada
- Sanitización automática de títulos y descripciones
- Límites de longitud: 200 caracteres para títulos, 1000 para descripciones
- Prevención de inyección de scripts maliciosos

### Rate Limiting
- **Importación**: 5 operaciones por minuto
- **Exportación**: 10 operaciones por minuto
- **Eliminación masiva**: 2 operaciones por 5 minutos
- **Agregar tareas**: 100 tareas por minuto

### Validación de Archivos
- Verificación de tipo de archivo (solo JSON)
- Límite de tamaño: 5MB por archivo
- Detección de contenido sospechoso
- Límite de 10,000 tareas por importación

### Logging de Seguridad
Todos los eventos de seguridad se registran con:
- Timestamp
- Tipo de evento
- Mensaje descriptivo
- Nivel de severidad
- Información del navegador

## 📁 Estructura del Proyecto

```
TaskApp/
├── index.html          # Página principal
├── app.js             # Lógica de la aplicación Vue.js
├── styles.css         # Estilos CSS
├── README.md          # Documentación
└── .gitignore         # Archivos ignorados por Git
```

## 🔧 Configuración

### Content Security Policy
La aplicación incluye una CSP estricta que permite:
- Scripts desde el dominio actual y CDNs confiables
- Estilos inline y desde CDNs
- Imágenes locales y data URIs
- Fuentes desde CDNs confiables

### Almacenamiento Local
- Límite de datos: 5MB para tareas
- Límite total estimado: 10MB
- Limpieza automática en caso de cuota excedida

## 🐛 Solución de Problemas

### La aplicación no carga
1. Verifica que JavaScript esté habilitado
2. Comprueba la consola del navegador para errores
3. Asegúrate de que Vue.js se carga correctamente desde el CDN

### Problemas de almacenamiento
1. Verifica el espacio disponible en localStorage
2. Exporta tus datos antes de limpiar el almacenamiento
3. Reduce el número de tareas si es necesario

### Errores de importación
1. Verifica que el archivo sea un JSON válido
2. Comprueba que el tamaño no exceda 5MB
3. Asegúrate de que el formato coincida con el de exportación

## 🤝 Contribución

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 🔮 Roadmap

- [ ] Autenticación de usuarios
- [ ] Sincronización en la nube
- [ ] Aplicación móvil
- [ ] Colaboración en tiempo real
- [ ] Notificaciones push
- [ ] Temas personalizables
- [ ] API REST

## 📞 Soporte

Si encuentras algún problema o tienes sugerencias, por favor:
1. Revisa los issues existentes
2. Crea un nuevo issue con detalles específicos
3. Incluye información del navegador y pasos para reproducir el problema

---

**TaskApp** - Gestión de tareas segura y eficiente 🚀