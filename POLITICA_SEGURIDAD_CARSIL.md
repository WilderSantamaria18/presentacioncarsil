# 🛡️ POLÍTICA GENERAL DE SEGURIDAD DE LA INFORMACIÓN - CARSIL SAC

Esta política constituye el pilar normativo para la gobernanza de datos en CARSIL SAC, estableciendo las directrices obligatorias para mitigar riesgos digitales y garantizar que la información estratégica —eje central de nuestras operaciones de bombeo e ingeniería de fluidos— sea gestionada bajo los más altos estándares de Confidencialidad, Integridad y Disponibilidad.

## 1. Matriz Operativa de Políticas e Implementación Técnica

| Código | Denominación Institucional | Propósito y Argumentación | Implementación Técnica en el Sistema |
| :--- | :--- | :--- | :--- |
| **CARSIL-POL-ACC** | **Blindaje de Accesos y Gestión de Identidades** | Mitigar el riesgo de suplantación y garantizar el no-repudio en las transacciones comerciales. | Bloqueo activo en `loginController.js` y `Usuario.js` (3 fallos / 10 min). |
| **CARSIL-POL-CIF** | **Resguardo de Cartera y Cifrado de Activos** | Salvaguardar la ventaja competitiva de CARSIL protegiendo datos de clientes y precios estratégicos. | Cifrado `bcrypt` de 12 rondas y conexiones seguras vía SSL/TLS 1.3. |
| **CARSIL-POL-INT** | **Garantía de Integridad en Facturación Técnica** | Asegurar la exactitud financiera y evitar alteraciones malintencionadas en el inventario y catálogo. | Triggers en BD MySQL y validación de esquemas en servicios de facturación. |
| **CARSIL-POL-INC** | **Respuesta ante Intrusiones y Contingencias** | Minimizar el impacto operativo y reputacional ante vectores de ataque (Ransomware/Fugas). | Middleware de Auditoría (`auditoria.js`) e inyección de logs de eventos. |
| **CARSIL-POL-BAK** | **Continuidad en Bóveda y Respaldo Proactivo** | Garantizar que el negocio retome operaciones en tiempo récord ante fallos catastróficos. | Almacenamiento semanal en frío (Offline) y backups diarios automáticos. |
| **CARSIL-POL-HUM** | **Ética y Confidencialidad del Talento CARSIL** | Blindar legalmente a la empresa ante el mal uso de información por personal interno. | Acuerdos de confidencialidad y revocación de privilegios en `usuarioController.js`. |
| **CARSIL-POL-DEV** | **Gestión de Cambios y Estabilidad del Software** | Prevenir la introducción de vulnerabilidades durante el mantenimiento de la plataforma. | Versionamiento en Git y Middlewares de sesión seguros en Express. |
| **CARSIL-POL-LEY** | **Gobierno de Datos Personales (Ley 29733)** | Cumplir estrictamente con el marco legal peruano para evitar sanciones administrativas y legales. | Módulo de Derechos ARCO y visibilidad restringida por Roles jerárquicos. |

---

**CÓDIGO**: CARSIL-SGSI-POL-001 | **VERSIÓN**: 4.0 | **FECHA**: 03 de Abril de 2026

## “ESTRATEGIA GENERAL DE SEGURIDAD DE LA INFORMACIÓN DE CARSIL SAC”

### I. Argumentación del Objetivo
Establecer el marco de referencia definitivo para la gestión proactiva de la seguridad en CARSIL SAC. El objetivo primordial es proteger los activos de información críticos —**especificaciones técnicas de bombas, proformas de alta ingeniería y carteras de clientes industriales**— contra amenazas internas y externas. Con ello, se asegura no solo el cumplimiento normativo, sino la **confianza de nuestros socios estratégicos** e industriales.

### II. Alcance Institucional
Esta política es de cumplimiento imperativo a través de todas las capas de la organización:
1. **Activos**: Datos comerciales, financieros, logs de auditoría y software de gestión.
2. **Personal**: Desde la Alta Gerencia hasta el personal operativo y contratistas externos.
3. **Dispositivos**: Servidores locales, estaciones de trabajo y dispositivos móviles de ventas.

### III. Marco Normativo de Referencia
*   **ISO/IEC 27001:2022**: Estándar internacional para la excelencia en SGSI.
*   **Ley N° 29733 (Protección de Datos Personales)**: Marco rector de privacidad en Perú.
*   **Ley N° 30096 (Ley de Delitos Informáticos)**: Referencia para la sanción de accesos ilícitos.

### IV. Directrices Técnicas Específicas: Argumentación

#### 4.1 Blindaje de Accesos (CARSIL-POL-ACC)
*   **Control de Intrusos**: Se mantiene activo el bloqueo dinámico de **10 minutos tras 3 intentos fallidos**, neutralizando ataques de fuerza bruta en los módulos de gestión sin comprometer permanentemente el acceso legítimo.

#### 4.2 Cifrado y Protección Estratégica (CARSIL-POL-CIF)
*   La cartera de clientes es el activo comercial más valioso de la empresa. Los datos sensibles se cifrarán mediante algoritmos de hash irreversibles (`bcrypt`). Las comunicaciones internas viajan siempre por protocolos de cifrado robusto.

#### 4.3 Integridad en la Gestión Comercial (CARSIL-POL-INT)
*   Toda modificación en el catálogo o facturación debe pasar por servicios validados que prevengan la inyección de datos erróneos o malintencionados, garantizando la fidelidad de los estados financieros.

---

### V. Matriz de Evaluación de Riesgos y Mitigación (CARSIL)

| Activo Crítico | Amenaza / Impacto | Riesgo Inherente | Control Técnico Implementado | Riesgo Residual |
| :--- | :--- | :--- | :--- | :--- |
| **Credenciales (AI-09)** | Fuerza Bruta | **20** (🔴) | **Bloqueo 10 min / 3 Fallos** | **4** (🟢) |
| **B.D. Clientes (AI-01)** | Inyección SQL | **20** (🔴) | Sanitización & Prepared Statements | **5** (🟢) |
| **Comprobantes (AI-04)** | Inconsistencia | **15** (🟠) | Validación de RUC y Totales | **6** (🟢) |
| **Nóminas (AI-07)** | Alteración | **15** (🟠) | Auditoría y Privilegio Mínimo | **5** (🟢) |
| **Catálogo (AI-02)** | Alteración precios | **12** (🟡) | Logs Automatizados (Triggers) | **4** (🟢) |

---

### VI. Modelo de Roles y Responsabilidades Corporativas

| Actor Institucional | Responsabilidad Principal en Seguridad |
| :--- | :--- |
| **Gerencia General** | Liderar la cultura de seguridad, asignar recursos económicos y aprobar normativas críticas. |
| **Comité de Ciberseguridad** | Supervisar el cumplimiento del SGSI, gestionar incidentes de alto impacto y proponer mejoras técnicas. |
| **Administrador de TI / CISO** | Implementar controles técnicos, gestionar el sistema de copias de seguridad y auditar accesos al servidor. |
| **Fuerza de Ventas y Administrativos** | Custodiar credenciales personales, reportar anomalías de inmediato y respetar la privacidad de los clientes. |

---

### VII. Régimen de Sanciones y Cumplimiento
El estricto cumplimiento de esta normativa es imperativo para salvaguardar el patrimonio informativo de **CARSIL SAC**. Cualquier acción u omisión que comprometa la integridad de la información técnica o comercial será calificada como **Falta Muy Grave**. 

Las sanciones operativas se aplicarán conforme al **Reglamento Interno de Trabajo (RIT)** de CARSIL SAC, sin perjuicio de las responsabilidades civiles y penales amparadas en la **Ley de Delitos Informáticos** y el marco legal vigente.

### VIII. Ciclo de Vida y Revisión del Documento
Esta política será revisada anualmente de forma programada o extraordinariamente ante cambios estructurales en la plataforma de software de la empresa o ante la aparición de nuevos vectores de riesgo.

---

### IX. Acta de Validación y Aprobación Institucional

| Elaboración Técnica | Validación Corporativa | Aprobación Ejecutiva |
| :--- | :--- | :--- |
| **Cesar Enrique Quispe Ovalle** | **Ing. Ricardo Villavicencio M.** | **Carlos Silva Luque** |
| Cargo: Consultor de TI / CISO | Cargo: Auditoria de Procesos | Cargo: Gerente General - CARSIL |
| Fecha: 03/04/2026 | Fecha: 03/04/2026 | Fecha: 03/04/2026 |
