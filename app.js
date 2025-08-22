const { createApp } = Vue;

createApp({
    data() {
        return {
            tasks: [],
            newTask: {
                title: '',
                description: '',
                priority: 'medium',
                dueDate: ''
            },
            currentFilter: 'all',
            editingTask: null,
            originalTitle: '',
            // Sistema de rate limiting
            rateLimiters: {
                import: { count: 0, resetTime: 0, limit: 5, window: 60000 }, // 5 importaciones por minuto
                export: { count: 0, resetTime: 0, limit: 10, window: 60000 }, // 10 exportaciones por minuto
                clearAll: { count: 0, resetTime: 0, limit: 2, window: 300000 }, // 2 eliminaciones masivas por 5 minutos
                addTask: { count: 0, resetTime: 0, limit: 100, window: 60000 } // 100 tareas nuevas por minuto
            }
        }
    },
    computed: {
        filteredTasks() {
            switch (this.currentFilter) {
                case 'pending':
                    return this.tasks.filter(task => !task.completed);
                case 'completed':
                    return this.tasks.filter(task => task.completed);
                case 'due-soon':
                    return this.dueSoonTasks.concat(this.overdueTasks);
                default:
                    return this.tasks;
            }
        },
        pendingTasks() {
            return this.tasks.filter(task => !task.completed);
        },
        completedTasks() {
            return this.tasks.filter(task => task.completed);
        },
        completionPercentage() {
            if (this.tasks.length === 0) return 0;
            return Math.round((this.completedTasks.length / this.tasks.length) * 100);
        },
        dueSoonTasks() {
            const now = new Date();
            const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
            
            return this.tasks.filter(task => {
                if (!task.dueDate || task.completed) return false;
                const dueDate = new Date(task.dueDate);
                return dueDate <= oneDayFromNow && dueDate >= now;
            });
        },
        overdueTasks() {
            const now = new Date();
            return this.tasks.filter(task => {
                if (!task.dueDate || task.completed) return false;
                const dueDate = new Date(task.dueDate);
                return dueDate < now;
            });
        }
    },
    methods: {
        addTask() {
            // Verificar rate limiting
            if (!this.checkRateLimit('addTask')) {
                return;
            }
            
            // Validar y sanitizar título
            const title = this.sanitizeString(this.newTask.title).trim();
            if (title === '' || title.length > 200) {
                this.showNotification('El título es requerido y debe tener menos de 200 caracteres', 'error');
                return;
            }
            
            // Sanitizar descripción
            let description = '';
            if (this.newTask.description) {
                description = this.sanitizeString(this.newTask.description).trim();
                if (description.length > 1000) {
                    description = description.substring(0, 1000);
                    this.showNotification('La descripción fue truncada a 1000 caracteres', 'warning');
                }
            }
            
            // Validar prioridad
            const validPriorities = ['low', 'medium', 'high'];
            const priority = validPriorities.includes(this.newTask.priority) ? this.newTask.priority : 'medium';
            
            const task = {
                id: Date.now() + Math.random(),
                title,
                description,
                completed: false,
                priority,
                dueDate: this.newTask.dueDate || null,
                createdAt: new Date(),
                editing: false
            };
            
            this.tasks.unshift(task);
            this.newTask.title = '';
            this.newTask.description = '';
            this.newTask.priority = 'medium';
            this.newTask.dueDate = '';
            this.saveTasks();
            this.showNotification('Tarea agregada exitosamente', 'success');
        },
        
        deleteTask(taskId) {
            const index = this.tasks.findIndex(task => task.id === taskId);
            if (index > -1) {
                const task = this.tasks[index];
                this.logSecurityEvent('task_delete', `Tarea eliminada: "${task.title}" (ID: ${task.id})`);
                
                this.tasks.splice(index, 1);
                this.saveTasks();
                this.showNotification('Tarea eliminada', 'info');
            }
        },
        
        updateTask(task) {
            this.saveTasks();
            const status = task.completed ? 'completada' : 'marcada como pendiente';
            this.showNotification(`Tarea ${status}`, 'success');
        },
        
        startEdit(task) {
            this.editingTask = task;
            this.originalTitle = task.title;
            this.originalDescription = task.description || '';
            task.editing = true;
            
            this.$nextTick(() => {
                const input = this.$refs.editInput?.[0];
                if (input) {
                    input.focus();
                    input.select();
                }
            });
        },
        
        finishEdit(task) {
            if (!task.editing) return; // Evitar ejecución múltiple
            
            // Validar y sanitizar título
            const sanitizedTitle = this.sanitizeString(task.title || '').trim();
            if (sanitizedTitle === '' || sanitizedTitle.length > 200) {
                task.title = this.originalTitle;
                this.showNotification('Título inválido, se restauró el valor original', 'warning');
            } else {
                task.title = sanitizedTitle;
            }
            
            // Validar y sanitizar descripción
            let sanitizedDescription = '';
            if (task.description !== undefined) {
                sanitizedDescription = this.sanitizeString(task.description).trim();
                if (sanitizedDescription.length > 1000) {
                    sanitizedDescription = sanitizedDescription.substring(0, 1000);
                    this.showNotification('Descripción truncada a 1000 caracteres', 'warning');
                }
            }
            task.description = sanitizedDescription || this.originalDescription;
            
            task.editing = false;
            this.editingTask = null;
            this.originalTitle = null;
            this.originalDescription = null;
            this.saveTasks();
            this.showNotification('Tarea actualizada', 'success');
        },
        
        cancelEdit(task) {
            if (!task.editing) return; // Evitar ejecución múltiple
            
            task.title = this.originalTitle;
            task.description = this.originalDescription;
            task.editing = false;
            this.editingTask = null;
            this.originalTitle = null;
            this.originalDescription = null;
        },
        
        getPriorityText(priority) {
            const priorities = {
                low: 'Baja',
                medium: 'Media',
                high: 'Alta'
            };
            return priorities[priority] || 'Media';
        },
        
        formatDate(date) {
            const now = new Date();
            const taskDate = new Date(date);
            const diffTime = Math.abs(now - taskDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays === 1) {
                return 'Hoy';
            } else if (diffDays === 2) {
                return 'Ayer';
            } else if (diffDays <= 7) {
                return `Hace ${diffDays - 1} días`;
            } else {
                return taskDate.toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                });
            }
        },
        
        isTaskOverdue(task) {
            if (!task.dueDate) return false;
            const now = new Date();
            const dueDate = new Date(task.dueDate);
            return dueDate < now && !task.completed;
        },
        
        isTaskDueSoon(task) {
            if (!task.dueDate) return false;
            const now = new Date();
            const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
            const dueDate = new Date(task.dueDate);
            return dueDate <= oneDayFromNow && dueDate >= now && !task.completed;
        },
        
        formatDueDate(dueDate) {
            if (!dueDate) return '';
            const now = new Date();
            const due = new Date(dueDate);
            const diffTime = due - now;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays < 0) {
                return `Vencida hace ${Math.abs(diffDays)} día(s)`;
            } else if (diffDays === 0) {
                return 'Vence hoy';
            } else if (diffDays === 1) {
                return 'Vence mañana';
            } else {
                return due.toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                });
            }
        },
        
        checkDueSoonNotifications() {
            const dueSoon = this.dueSoonTasks;
            const overdue = this.overdueTasks;
            
            if (dueSoon.length > 0) {
                const message = dueSoon.length === 1 
                    ? `Tienes 1 tarea que vence pronto: "${dueSoon[0].title}"`
                    : `Tienes ${dueSoon.length} tareas que vencen pronto`;
                this.showNotification(message, 'warning');
            }
            
            if (overdue.length > 0) {
                const message = overdue.length === 1 
                    ? `Tienes 1 tarea vencida: "${overdue[0].title}"`
                    : `Tienes ${overdue.length} tareas vencidas`;
                this.showNotification(message, 'error');
            }
        },
        
        saveTasks() {
            try {
                const tasksData = JSON.stringify(this.tasks);
                const timestamp = new Date().toISOString();
                
                // Verificar límites de tamaño antes de guardar
                const maxSize = 5 * 1024 * 1024; // 5MB
                if (tasksData.length > maxSize) {
                    console.error('Datos demasiado grandes para localStorage');
                    this.showNotification('Error: demasiadas tareas para guardar localmente', 'error');
                    return;
                }
                
                // Verificar espacio disponible en localStorage
                const totalSize = this.getLocalStorageSize() + tasksData.length;
                const storageLimit = 10 * 1024 * 1024; // 10MB límite estimado
                
                if (totalSize > storageLimit) {
                    this.showNotification('Advertencia: espacio de almacenamiento casi lleno', 'warning');
                }
                
                localStorage.setItem('taskapp-tasks', tasksData);
                localStorage.setItem('taskapp-last-update', timestamp);
                
                // Simular sincronización en tiempo real
                this.broadcastUpdate();
                
            } catch (error) {
                console.error('Error al guardar tareas:', error);
                
                // Manejar diferentes tipos de errores de localStorage
                if (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
                    this.handleStorageQuotaExceeded();
                } else if (error.name === 'SecurityError') {
                    this.showNotification('Error de seguridad: no se puede acceder al almacenamiento local', 'error');
                } else {
                    this.showNotification('Error al guardar datos: ' + error.message, 'error');
                }
            }
        },
        
        loadTasks() {
            try {
                const savedTasks = localStorage.getItem('taskapp-tasks');
                if (savedTasks) {
                    // Validar tamaño del contenido
                    if (savedTasks.length > 5 * 1024 * 1024) { // 5MB
                        console.error('Datos en localStorage demasiado grandes');
                        this.showNotification('Error: datos corruptos detectados', 'error');
                        return;
                    }
                    
                    const parsedTasks = JSON.parse(savedTasks);
                    
                    // Validar que sea un array
                    if (!Array.isArray(parsedTasks)) {
                        console.error('Datos en localStorage no son un array válido');
                        this.showNotification('Error: formato de datos inválido', 'error');
                        this.tasks = [];
                        return;
                    }
                    
                    // Validar y sanitizar cada tarea
                    const validatedTasks = [];
                    for (const task of parsedTasks) {
                        const validatedTask = this.validateAndSanitizeTask(task);
                        if (validatedTask) {
                            validatedTasks.push(validatedTask);
                        }
                    }
                    
                    this.tasks = validatedTasks;
                    
                    // Si se perdieron tareas durante la validación, notificar
                    if (validatedTasks.length < parsedTasks.length) {
                        const lost = parsedTasks.length - validatedTasks.length;
                        this.showNotification(`Se eliminaron ${lost} tarea(s) con datos inválidos`, 'warning');
                    }
                }
                
                const lastUpdate = localStorage.getItem('taskapp-last-update');
                if (lastUpdate) {
                    try {
                        const updateDate = new Date(lastUpdate);
                        if (!isNaN(updateDate.getTime())) {
                            console.log('Datos cargados desde:', updateDate.toLocaleString());
                        }
                    } catch (dateError) {
                        console.error('Fecha de última actualización inválida:', dateError);
                    }
                }
            } catch (error) {
                console.error('Error al cargar tareas:', error);
                this.showNotification('Error al cargar datos: formato JSON inválido', 'error');
                this.tasks = []; // Resetear a array vacío en caso de error
            }
        },
        
        broadcastUpdate() {
            // Simular broadcast para sincronización en tiempo real
            // En una implementación real, aquí se enviarían los datos a un servidor
            const event = new CustomEvent('taskapp-update', {
                detail: {
                    tasks: this.tasks,
                    timestamp: new Date().toISOString()
                }
            });
            window.dispatchEvent(event);
        },
        
        handleExternalUpdate(event) {
            // Manejar actualizaciones externas (simulación de tiempo real)
            const { tasks, timestamp } = event.detail;
            const lastUpdate = localStorage.getItem('taskapp-last-update');
            
            // No actualizar si hay una tarea en edición
            if (this.editingTask) {
                return;
            }
            
            if (!lastUpdate || new Date(timestamp) > new Date(lastUpdate)) {
                this.tasks = tasks.map(task => ({
                    ...task,
                    createdAt: new Date(task.createdAt),
                    editing: false
                }));
                this.showNotification('Datos sincronizados', 'info');
            }
        },
        
        showNotification(message, type = 'info') {
            // Crear notificación temporal
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.textContent = message;
            
            document.body.appendChild(notification);
            
            // Mostrar con animación
            setTimeout(() => {
                notification.classList.add('show');
            }, 100);
            
            // Ocultar después de 3 segundos
            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => {
                    document.body.removeChild(notification);
                }, 300);
            }, 3000);
        },
        
        // Funciones para manejo de tiempo real
        startRealtimeSync() {
            // Verificar cambios cada 5 segundos (simulación)
            setInterval(() => {
                this.checkForUpdates();
            }, 5000);
        },
        
        checkForUpdates() {
            // En una implementación real, aquí se consultaría un servidor
            // Por ahora, solo verificamos si hay cambios en localStorage de otras pestañas
            
            // No actualizar si hay una tarea en edición
            if (this.editingTask) {
                return;
            }
            
            const currentData = localStorage.getItem('taskapp-tasks');
            const currentTasks = JSON.stringify(this.tasks);
            
            if (currentData && currentData !== currentTasks) {
                this.loadTasks();
                this.showNotification('Datos actualizados desde otra pestaña', 'info');
            }
        },
        
        // Función para exportar datos
        exportTasks() {
            // Verificar rate limiting
            if (!this.checkRateLimit('export')) {
                return;
            }
            
            this.logSecurityEvent('export_attempt', `Exportación de ${this.tasks.length} tareas iniciada`);
            
            const dataStr = JSON.stringify(this.tasks, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);
            
            const link = document.createElement('a');
            link.href = url;
            const filename = `taskapp-backup-${new Date().toISOString().split('T')[0]}.json`;
            link.download = filename;
            link.click();
            
            URL.revokeObjectURL(url);
            this.logSecurityEvent('export_success', `Tareas exportadas exitosamente a ${filename}`);
            this.showNotification('Datos exportados exitosamente', 'success');
        },
        
        // Función para importar datos
        importTasks(event) {
            const file = event.target.files[0];
            if (!file) return;
            
            // Verificar rate limiting
            if (!this.checkRateLimit('import')) {
                return;
            }
            
            this.logSecurityEvent('import_attempt', `Intento de importación de archivo: ${file.name}, tamaño: ${file.size} bytes`);
            
            // Validación de tipo de archivo
            if (!file.type.includes('json') && !file.name.endsWith('.json')) {
                this.logSecurityEvent('import_rejected', `Archivo rechazado por tipo inválido: ${file.type}`, 'warning');
                this.showNotification('Error: Solo se permiten archivos JSON', 'error');
                return;
            }
            
            // Validación de tamaño de archivo (máximo 5MB)
            const maxFileSize = 5 * 1024 * 1024; // 5MB
            if (file.size > maxFileSize) {
                this.logSecurityEvent('import_rejected', `Archivo rechazado por tamaño excesivo: ${file.size} bytes`, 'warning');
                this.showNotification('Error: El archivo es demasiado grande (máximo 5MB)', 'error');
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const content = e.target.result;
                    
                    // Validar que el contenido no sea demasiado grande (5MB)
                    if (content.length > maxFileSize) {
                        this.logSecurityEvent('import_rejected', `Contenido demasiado grande: ${content.length} caracteres`, 'warning');
                        this.showNotification('El contenido del archivo es demasiado grande', 'error');
                        return;
                    }
                    
                    // Validar contenido sospechoso antes de parsear
                    if (this.detectSuspiciousContent(content)) {
                        this.logSecurityEvent('import_rejected', 'Contenido sospechoso detectado en archivo', 'error');
                        this.showNotification('Archivo rechazado: contenido potencialmente malicioso detectado', 'error');
                        return;
                    }
                    
                    const importedData = JSON.parse(content);
                    
                    // Validar que sea un array
                    if (!Array.isArray(importedData)) {
                        this.logSecurityEvent('import_rejected', 'Formato inválido: no es un array', 'warning');
                        this.showNotification('Formato de archivo inválido: debe ser un array de tareas', 'error');
                        return;
                    }
                    
                    // Validar límite de tareas (máximo 10,000)
                    if (importedData.length > 10000) {
                        this.logSecurityEvent('import_rejected', `Demasiadas tareas: ${importedData.length}`, 'warning');
                        this.showNotification('El archivo contiene demasiadas tareas (máximo 10,000)', 'error');
                        return;
                    }
                    
                    // Validar y sanitizar cada tarea
                    const validatedTasks = [];
                    let rejectedCount = 0;
                    
                    for (const task of importedData) {
                        const validatedTask = this.validateAndSanitizeTask(task);
                        if (validatedTask) {
                            validatedTasks.push(validatedTask);
                        } else {
                            rejectedCount++;
                        }
                    }
                    
                    if (validatedTasks.length === 0) {
                        this.logSecurityEvent('import_rejected', 'No se encontraron tareas válidas', 'warning');
                        this.showNotification('No se encontraron tareas válidas en el archivo', 'error');
                        return;
                    }
                    
                    this.tasks = validatedTasks;
                    this.saveTasks();
                    
                    let message = `${validatedTasks.length} tareas importadas exitosamente`;
                    if (rejectedCount > 0) {
                        message += ` (${rejectedCount} tareas rechazadas por seguridad)`;
                    }
                    
                    this.logSecurityEvent('import_success', `Importación exitosa: ${validatedTasks.length} tareas, ${rejectedCount} rechazadas`);
                    this.showNotification(message, 'success');
                    
                } catch (error) {
                    this.logSecurityEvent('import_error', `Error al procesar archivo: ${error.message}`, 'error');
                    console.error('Error al importar:', error);
                    this.showNotification('Error al procesar el archivo: formato JSON inválido', 'error');
                }
            };
            
            reader.onerror = () => {
                this.showNotification('Error al leer el archivo', 'error');
            };
            
            reader.readAsText(file);
        },
        
        // Función para calcular el tamaño usado en localStorage
        getLocalStorageSize() {
            let total = 0;
            try {
                for (let key in localStorage) {
                    if (localStorage.hasOwnProperty(key)) {
                        total += localStorage[key].length + key.length;
                    }
                }
            } catch (error) {
                console.error('Error calculando tamaño de localStorage:', error);
            }
            return total;
        },
        
        // Función para manejar cuota excedida en localStorage
        handleStorageQuotaExceeded() {
            this.logSecurityEvent('storage_quota_exceeded', 'Cuota de almacenamiento excedida, intentando liberar espacio');
            this.showNotification('Almacenamiento lleno. Eliminando datos antiguos...', 'warning');
            
            try {
                // Intentar liberar espacio eliminando datos no esenciales
                const keysToRemove = [];
                for (let key in localStorage) {
                    if (key.startsWith('taskapp-') && key !== 'taskapp-tasks' && key !== 'taskapp-last-update') {
                        keysToRemove.push(key);
                    }
                }
                
                // Eliminar claves no esenciales
                keysToRemove.forEach(key => {
                    localStorage.removeItem(key);
                });
                
                // Si aún no hay espacio, reducir el número de tareas
                if (this.tasks.length > 100) {
                    const oldTasksCount = this.tasks.length;
                    // Mantener solo las 100 tareas más recientes
                    this.tasks = this.tasks.slice(0, 100);
                    
                    // Intentar guardar nuevamente
                    localStorage.setItem('taskapp-tasks', JSON.stringify(this.tasks));
                    localStorage.setItem('taskapp-last-update', new Date().toISOString());
                    
                    this.showNotification(`Se eliminaron ${oldTasksCount - 100} tareas antiguas para liberar espacio`, 'info');
                    this.logSecurityEvent('storage_recovery_success', `Espacio recuperado eliminando ${oldTasksCount - 100} tareas`);
                } else {
                    this.showNotification('No se pudo liberar suficiente espacio de almacenamiento', 'error');
                    this.logSecurityEvent('storage_recovery_failed', 'No se pudo liberar suficiente espacio');
                }
                
            } catch (retryError) {
                console.error('Error al intentar liberar espacio:', retryError);
                this.logSecurityEvent('storage_critical_error', `Error crítico de almacenamiento: ${retryError.message}`, 'error');
                this.showNotification('Error crítico de almacenamiento. Considera exportar tus datos.', 'error');
            }
        },
        
        // Sistema de rate limiting


        checkRateLimit(operation) {
            const now = Date.now();
            const limiter = this.rateLimiters[operation];
            
            if (!limiter) return true; // Operación no limitada
            
            // Resetear contador si ha pasado la ventana de tiempo
            if (now > limiter.resetTime) {
                limiter.count = 0;
                limiter.resetTime = now + limiter.window;
            }
            
            // Verificar si se ha excedido el límite
            if (limiter.count >= limiter.limit) {
                const remainingTime = Math.ceil((limiter.resetTime - now) / 1000);
                this.logSecurityEvent('rate_limit_exceeded', `Rate limit excedido para ${operation}. Reintentar en ${remainingTime}s`, 'warning');
                this.showNotification(`Demasiadas operaciones. Espera ${remainingTime} segundos.`, 'warning');
                return false;
            }
            
            limiter.count++;
            return true;
        },

        // Sistema de logging de seguridad
        logSecurityEvent(eventType, message, severity = 'info') {
            const timestamp = new Date().toISOString();
            const logEntry = {
                timestamp,
                eventType,
                message,
                severity,
                userAgent: navigator.userAgent,
                url: window.location.href
            };
            
            // Log en consola para desarrollo
            console.log(`[SECURITY LOG] ${timestamp} - ${eventType}: ${message}`);
            
            // En un entorno de producción, esto se enviaría a un servidor de logs
            try {
                const securityLogs = JSON.parse(localStorage.getItem('security_logs') || '[]');
                securityLogs.push(logEntry);
                
                // Mantener solo los últimos 100 logs para evitar llenar el almacenamiento
                if (securityLogs.length > 100) {
                    securityLogs.splice(0, securityLogs.length - 100);
                }
                
                localStorage.setItem('security_logs', JSON.stringify(securityLogs));
            } catch (error) {
                console.error('Error al guardar log de seguridad:', error);
            }
        },
        
        // Función para obtener logs de seguridad (útil para debugging)
        getSecurityLogs() {
            try {
                return JSON.parse(localStorage.getItem('security_logs') || '[]');
            } catch (error) {
                console.error('Error al obtener logs de seguridad:', error);
                return [];
            }
        },

        // Función para detectar contenido sospechoso
        detectSuspiciousContent(content) {
            // Patrones sospechosos que podrían indicar contenido malicioso
            const suspiciousPatterns = [
                /<script[^>]*>/i,
                /javascript:/i,
                /on\w+\s*=/i, // eventos como onclick, onload, etc.
                /eval\s*\(/i,
                /Function\s*\(/i,
                /setTimeout\s*\(/i,
                /setInterval\s*\(/i,
                /document\.(write|writeln|createElement)/i,
                /window\.(location|open)/i,
                /innerHTML\s*=/i,
                /outerHTML\s*=/i,
                /\\u[0-9a-fA-F]{4}/g, // Unicode escape sequences excesivos
                /\\x[0-9a-fA-F]{2}/g, // Hex escape sequences excesivos
                /__proto__/i,
                /constructor/i,
                /prototype/i
            ];
            
            // Verificar patrones sospechosos
            for (const pattern of suspiciousPatterns) {
                if (pattern.test(content)) {
                    this.logSecurityEvent('suspicious_pattern_detected', `Patrón sospechoso detectado: ${pattern}`, 'warning');
                    return true;
                }
            }
            
            // Verificar longitud excesiva de strings (posible ofuscación)
            const lines = content.split('\n');
            for (const line of lines) {
                if (line.length > 10000) {
                    this.logSecurityEvent('suspicious_long_line', `Línea excesivamente larga detectada: ${line.length} caracteres`, 'warning');
                    return true;
                }
            }
            
            // Verificar anidamiento excesivo (posible bomba JSON)
            const maxDepth = 50;
            let depth = 0;
            let maxDepthFound = 0;
            
            for (const char of content) {
                if (char === '{' || char === '[') {
                    depth++;
                    maxDepthFound = Math.max(maxDepthFound, depth);
                } else if (char === '}' || char === ']') {
                    depth--;
                }
                
                if (maxDepthFound > maxDepth) {
                    this.logSecurityEvent('suspicious_deep_nesting', `Anidamiento excesivo detectado: ${maxDepthFound} niveles`, 'warning');
                    return true;
                }
            }
            
            return false;
        },
        
        // Función para validar y sanitizar tareas
        validateAndSanitizeTask(task) {
            try {
                // Validar que sea un objeto
                if (!task || typeof task !== 'object') {
                    return null;
                }
                
                // Validar campos requeridos
                if (!task.title || typeof task.title !== 'string') {
                    return null;
                }
                
                // Sanitizar y validar título
                const title = this.sanitizeString(task.title).trim();
                if (title.length === 0 || title.length > 200) {
                    return null;
                }
                
                // Sanitizar descripción
                let description = '';
                if (task.description && typeof task.description === 'string') {
                    description = this.sanitizeString(task.description).trim();
                    if (description.length > 1000) {
                        description = description.substring(0, 1000);
                    }
                }
                
                // Validar prioridad
                const validPriorities = ['low', 'medium', 'high'];
                const priority = validPriorities.includes(task.priority) ? task.priority : 'medium';
                
                // Validar fecha de vencimiento
                let dueDate = null;
                if (task.dueDate) {
                    const date = new Date(task.dueDate);
                    if (!isNaN(date.getTime())) {
                        dueDate = task.dueDate;
                    }
                }
                
                // Validar fecha de creación
                let createdAt = new Date();
                if (task.createdAt) {
                    const date = new Date(task.createdAt);
                    if (!isNaN(date.getTime())) {
                        createdAt = date;
                    }
                }
                
                // Validar estado completado
                const completed = Boolean(task.completed);
                
                // Generar ID único si no existe o es inválido
                let id = task.id;
                if (!id || typeof id !== 'number') {
                    id = Date.now() + Math.random();
                }
                
                return {
                    id,
                    title,
                    description,
                    completed,
                    priority,
                    dueDate,
                    createdAt,
                    editing: false
                };
                
            } catch (error) {
                console.error('Error validando tarea:', error);
                return null;
            }
        },
        
        // Función para sanitizar strings
        sanitizeString(str) {
            if (typeof str !== 'string') return '';
            
            // Remover caracteres peligrosos y scripts
            return str
                .replace(/<script[^>]*>.*?<\/script>/gi, '') // Remover scripts
                .replace(/<[^>]*>/g, '') // Remover HTML tags
                .replace(/javascript:/gi, '') // Remover javascript:
                .replace(/on\w+\s*=/gi, '') // Remover event handlers
                .replace(/&lt;script/gi, '') // Remover scripts codificados
                .replace(/&gt;/gi, '') // Remover > codificado
                .trim();
        },
        
        // Función para borrar todas las tareas
        clearAllTasks() {
            // Verificar rate limiting
            if (!this.checkRateLimit('clearAll')) {
                return;
            }
            
            const taskCount = this.tasks.length;
            this.logSecurityEvent('clear_all_attempt', `Intento de eliminación de todas las tareas (${taskCount} tareas)`, 'warning');
            
            const confirmMessage = '¿Estás seguro de que quieres borrar TODAS las tareas? Esta acción no se puede deshacer.';
            
            if (confirm(confirmMessage)) {
                this.tasks = [];
                this.saveTasks();
                
                // Limpiar también el localStorage completamente
                localStorage.removeItem('taskapp-tasks');
                localStorage.removeItem('taskapp-last-update');
                
                this.logSecurityEvent('clear_all_success', `Todas las tareas eliminadas (${taskCount} tareas)`, 'warning');
                this.showNotification('Todas las tareas han sido eliminadas', 'info');
                
                // Broadcast para sincronizar con otras pestañas
                this.broadcastUpdate();
            } else {
                this.logSecurityEvent('clear_all_cancelled', 'Eliminación de todas las tareas cancelada por el usuario');
            }
        }
    },
    
    mounted() {
        // Cargar datos al iniciar la aplicación
        this.loadTasks();
        
        // Configurar sincronización en tiempo real
        this.startRealtimeSync();
        
        // Escuchar eventos de actualización
        window.addEventListener('taskapp-update', this.handleExternalUpdate);
        
        // Escuchar cambios en localStorage de otras pestañas
        window.addEventListener('storage', (e) => {
            if (e.key === 'taskapp-tasks') {
                this.loadTasks();
                this.showNotification('Sincronizado con otra pestaña', 'info');
            }
        });
        
        // Guardar datos antes de cerrar la ventana
        window.addEventListener('beforeunload', () => {
            this.saveTasks();
        });
        
        // Verificar tareas próximas a vencer al cargar
        setTimeout(() => {
            this.checkDueSoonNotifications();
        }, 2000);
        
        // Verificar tareas próximas a vencer cada 30 minutos
        setInterval(() => {
            this.checkDueSoonNotifications();
        }, 30 * 60 * 1000);
        
        console.log('TaskApp iniciada correctamente');
        this.showNotification('¡Bienvenido a TaskApp!', 'success');
    },
    
    beforeUnmount() {
        // Limpiar event listeners
        window.removeEventListener('taskapp-update', this.handleExternalUpdate);
    }
}).mount('#app');