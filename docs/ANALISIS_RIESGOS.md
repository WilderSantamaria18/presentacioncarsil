# 📊 ANÁLISIS DE RIESGOS
## Sistema de Gestión de Proformas, Facturas y Recursos Humanos - CARSIL SAC

**Fecha**: 28 de Marzo de 2026  
**Proyecto**: TAP - Desarrollo de Sistemas de Información  
**Empresa**: CARSIL Equipos y Servicios SAC  

---

El análisis de riesgos constituye un proceso fundamental dentro de la gestión de la seguridad de la información, ya que permite identificar las posibles amenazas que podrían afectar los activos de información de una organización y establecer medidas para prevenir o mitigar dichos riesgos.

En el contexto del Sistema Web de Gestión de Proformas, Facturas y Recursos Humanos propuesto para CARSIL Equipos y Servicios SAC, el análisis de riesgos permite evaluar las posibles vulnerabilidades que podrían comprometer la seguridad de los datos comerciales, la integridad de los registros de operaciones y la correcta ejecución de procesos críticos de negocio. CARSIL, como empresa con más de 30 años de operación caracterizada por procesos predominantemente manuales según se identificó en el ANEXO_2, presenta desafíos particulares en la transición hacia sistemas automatizados integrados.

Uno de los principales activos de información en este sistema es la base de datos centralizada que contiene información de clientes, catálogo de productos, registros de proformas y facturas, datos de empleados, historiales de asistencia y remuneración, así como información de proveedores y reportes analíticos. La pérdida, alteración o acceso no autorizado a esta información podría generar graves consecuencias tanto a nivel operativo (parálisis de operaciones comerciales) como legal y tributario (incumplimiento con regulaciones SUNAT, pérdida de documentación de respaldo).

Entre las principales amenazas que pueden afectar estos activos se encuentran el acceso no autorizado al sistema por usuarios sin credenciales adecuadas, errores en el registro de información causados por falta de validación de datos, manipulación indebida de registros críticos como facturas o cálculos de nómina, fallas en los sistemas informáticos que paralicen las operaciones, e intentos de suplantación de identidad durante los procesos de acceso al sistema. Adicionalmente, existe riesgo de pérdida de información por ausencia de mecanismos de respaldo documentados y gestión inadecuada de datos durante la migración desde sistemas manuales a la plataforma automatizada.

Asimismo, existen vulnerabilidades asociadas al uso de sistemas manuales o procesos no automatizados que actualmente prevalecen en CARSIL, tales como la duplicidad de registros en diferentes formatos (Excel, papel), la falta de verificación adecuada de datos durante la entrada manual, la ausencia de mecanismos de control de acceso robustos en los procedimientos actuales, inconsistencias entre diferentes fuentes de información, y la imposibilidad de auditar quién realizó qué cambios en los registros históricos. Estos procesos manuales generan ineficiencias operativas, aumentan la probabilidad de errores, y hacen imposible mantener trazabilidad completa de operaciones críticas.

Para reducir estos riesgos, es necesario implementar controles de seguridad que permitan proteger la información y garantizar la confiabilidad del sistema. Entre estos controles se incluyen:

**Control de Autenticación y Autorización**: El sistema implementa un sistema robusto de autenticación mediante credenciales de usuario y contraseña con hashing bcrypt (verificado en Usuario.js), permitiendo que solo usuarios autorizados accedan al sistema. El control de acceso basado en roles (middleware/auth.js) asegura que diferentes tipos de usuarios (Admin, Supervisor, Empleado, Contador) tengan acceso diferenciado a funcionalidades críticas según su rol dentro de CARSIL, previniendo el acceso de usuarios sin permisos a información sensible.

**Sistema de Auditoría Completo**: El sistema implementa un middleware de auditoría integral (middleware/auditoria.js) que registra automáticamente todas las operaciones críticas en una tabla AUDITORIA de la base de datos. Este registro incluye quién ejecutó qué operación, cuándo se realizó, y cuál fue el resultado, permitiendo trazabilidad completa de cambios en información sensible como facturas, nóminas, y datos de clientes. Esta capacidad de auditoría responde directamente a la necesidad de cumplimiento tributario y permite detectar manipulación indebida de datos.

**Manejo Robusto de Errores**: Todos los controladores principales (auditoriaController.js, empleadoController.js, proformaController.js, y otros) implementan bloques try-catch que capturan excepciones no previstas, evitando que errores técnicos expongan información sensible o dejen el sistema en estado inconsistente. Los errores se comunican al usuario a través de mensajes en flash, mejorando la resiliencia del sistema frente a operaciones inválidas.

**Protección de Sesiones de Usuario**: El sistema implementa un timeout de 10 minutos de inactividad (cookie.maxAge en app.js), lo que previene que sesiones abandonadas sean utilizadas por terceros para acceder a datos o realizar operaciones no autorizadas. Las sesiones se gestionan activamente mediante middleware de Express.js, proporcionando separación y aislamiento entre usuarios concurrentes.

**Validación de Integridad de Datos**: El sistema realiza validaciones de entrada en los controladores, verificando que los datos ingresados cumplan con los formatos y valores esperados antes de permitir operaciones críticas. Asimismo, la base de datos está estructurada con constrains y triggers automáticos (como los implementados en venta_triggers.sql) que garantizan consistencia de datos.

La implementación de estos controles permitirá fortalecer la seguridad del sistema, mejorar la gestión de la información y reducir la probabilidad de que ocurran incidentes que comprometan la integridad de los datos operacionales, la confidencialidad de la información de clientes y empleados, y la trazabilidad de operaciones financieras y tributarias de CARSIL. Adicionalmente, estos controles automatizados eliminarán las vulnerabilidades inherentes a los procesos manuales actuales, reduciéndose significativamente los riesgos de duplicidad de registros, errores de entrada manual, y falta de auditabilidad que caracteriza a los sistemas legacy de CARSIL.

---

---

## 📋 CONSIDERACIONES ESPECIALES Y RECOMENDACIONES

### Mitigación de Riesgos Arquitectónicos

Aunque el sistema implementa controles robustos de seguridad en aplicación, existen consideraciones de arquitectura que deben ser documentadas. El sistema actual funciona en una única instancia de Node.js sin clustering o supervisor de procesos automático. Para mitigar el riesgo de indisponibilidad, se recomienda implementar PM2 como supervisor de procesos que reinicie automáticamente la aplicación en caso de caída, y establecer procedimientos operacionales documentados en CARSIL para monitoreo regular del servicio.

### Logging y Diagnosticabilidad

Los errores técnicos de aplicación se registran actualmente en console.error(), lo que resulta en pérdida de información al reiniciar el proceso. Para mejorar la diagnosticabilidad de incidentes, se recomienda implementar un sistema de logging persistente con Winston o Pino que escriba errores en archivos con rotación automática, permitiendo investigación posterior de problemas intermitentes o patrones de falta de confiabilidad.

### Validación de Infraestructura en CARSIL

El Check-list de análisis de sistemas existentes (ANEXO_2) fue diseñado pero aún no ha sido completado en CARSIL. Se recomienda completar este check-list para validar que la infraestructura actual (hardware, versión de MySQL, conectividad, capacidad de almacenamiento) cumple con los requisitos mínimos especificados en README.md. Esto es crítico para prevenir problemas de compatibilidad durante despliegue en producción.

### Documentación Técnica y Mantenibilidad

Se recomienda agregar documentación JSDoc en funciones críticas (reporteController.js, remuneracionController.js) y crear un documento de referencia que explique fórmulas de negocio y algoritmos complejos. Esto facilitará la capacitación de personal de CARSIL y el soporte técnico futuro.

### Migración de Datos Legacy

Es esencial desarrollar un plan de migración detallado que especifique cómo se trasladarán datos de sistemas manuales (Excel, papel) a la base de datos centralizada, incluyendo validación de integridad de datos y plan de conciliación post-migración.

---## 🏁 CONCLUSIÓN

El Sistema Web de Gestión de Proformas, Facturas y Recursos Humanos para CARSIL Equipos y Servicios SAC implementa un conjunto completo y bien estructurado de controles de seguridad que abordan directamente las amenazas y vulnerabilidades identificadas en el análisis de riesgos. Estos controles, especialmente la autenticación basada en roles, el sistema integral de auditoría en base de datos, el manejo robusto de errores, y la protección de sesiones de usuario, generan una arquitectura de seguridad que es fundamentalmente más robusta que los procesos manuales actualmente prevalentes en CARSIL.

La implementación de estos controles automatizados permitirá fortalecer significativamente la seguridad del sistema, mejorar considerablemente la gestión de la información corporativa, y reducir drásticamente la probabilidad de que ocurran incidentes que comprometan la integridad de los datos operacionales, la confidencialidad de información sensible, o la trazabilidad de operaciones financieras y tributarias.

Complementariamente, la automatización de procesos mediante este sistema elimina las vulnerabilidades inherentes a los procesos manuales que caracterizan a la operación actual de CARSIL: elimina la duplicidad de registros en múltiples formatos, garantiza validación consistente de datos mediante validaciones programáticas, establece mecanismos robusto de control de acceso en lugar de confiar en procedimientos informales, sincroniza información en una única fuente de verdad, y proporciona trazabilidad completa y auditabilidad de todas las operaciones críticas.

En conclusión, el sistema propuesto es técnicamente viable y proporciona una arquitectura de seguridad sólida que cumple con los requisitos identificados y mitiga efectivamente los riesgos principales identificados en este análisis. La implementación de las recomendaciones adicionales documentadas fortalecerá aún más la confiabilidad operacional y la capacidad de diagnóstico post-implementación.

---

**Documento elaborado**: 28 de Marzo de 2026  
**Validado contra**: app.js, package.json, controladores, ANEXO_2, middleware/auth.js, middleware/auditoria.js, modelos  
**Estado**: Análisis de Riesgos Completo - Sistema viable para implementación TAP

