# 🛡️ POLÍTICA GENERAL DE SEGURIDAD DE LA INFORMACIÓN - CARSIL SAC

Esta política constituye el pilar normativo para la gobernanza de datos en CARSIL SAC, estableciendo las directrices obligatorias para mitigar riesgos digitales y garantizar que la información estratégica —eje central de nuestras operaciones de bombeo e ingeniería de fluidos— sea gestionada bajo los más altos estándares de Confidencialidad, Integridad y Disponibilidad.

## 1. Matriz Operativa de Políticas e Implementación Técnica

| Código | Nombre de la Política | Objetivo | Relación de Activos |
| :--- | :--- | :--- | :--- |
| **CARSIL-POL-ACC** | **Gestión de Accesos** | Mitigar el riesgo de suplantación y garantizar el no repudio en las transacciones con control de acceso por rol en Web y App Android, detección de inactividad a los 5 minutos y biometría para usuarios por dispositivo. | **AI-009, AI-008** |
| **CARSIL-POL-CI** | **Protección y Cifrado de Datos** | Salvaguardar la ventaja competitiva de CARSIL protegiendo datos de clientes y precios estratégicos mediante cifrado de credenciales con `bcrypt`. | **AI-001, AI-005** |
| **CARSIL-POL-INT** | **Integridad en Proformas** | Asegurar la exactitud en el inventario de productos. | **AI-004, AI-002** |
| **CARSIL-POL-DEV** | **Gestión de Cambios** | Evitar vulnerabilidades por errores de desarrollo aplicando control de versiones, revisión técnica y despliegues controlados para Web y App Android. | **Todos los activos de información** |
| **CARSIL-POL-INC** | **Respuesta ante Incidentes y Contingencias** | Detectar, registrar y responder incidentes con trazabilidad de eventos, auditoría de accesos y reporte oportuno desde operaciones Web. | **AI-008, AI-009** |

---

**CÓDIGO**: CARSIL-SGSI-POL-001 | **VERSIÓN**: 4.0 | **FECHA**: 03 de Abril de 2026

## “ESTRATEGIA GENERAL DE SEGURIDAD DE LA INFORMACIÓN DE CARSIL SAC”

### I. Argumentación del Objetivo
Establecer el marco de referencia definitivo para la gestión proactiva de la seguridad en CARSIL SAC. El objetivo primordial es proteger los activos de información críticos —**especificaciones técnicas de bombas, proformas de alta ingeniería y carteras de clientes industriales**— contra amenazas internas y externas. Con ello, se asegura no solo el cumplimiento normativo, sino la **confianza de nuestros socios estratégicos** e industriales.

### II. Alcance Institucional
Esta política es de cumplimiento imperativo a través de todas las capas de la organización:
1. **Activos**: Datos comerciales, financieros, logs de auditoría y software de gestión generados en plataforma Web y App Android.
2. **Personal**: Desde la Alta Gerencia hasta el personal operativo y contratistas externos.
3. **Dispositivos**: Servidores locales, estaciones de trabajo, tablets y smartphones Android de ventas/campo.

### III. Marco Normativo de Referencia
*   **ISO/IEC 27001:2022**: Estándar internacional para la excelencia en SGSI.
*   **Ley N° 29733 (Protección de Datos Personales)**: Marco rector de privacidad en Perú.
*   **Ley N° 30096 (Ley de Delitos Informáticos)**: Referencia para la sanción de accesos ilícitos.
*   **Implementación Técnica Institucional**: Arquitectura Node.js/Express/MySQL y aplicación móvil Android integrada al mismo marco SGSI.

### IV. Directrices Técnicas Específicas: Argumentación

#### 4.1 Blindaje de Accesos (CARSIL-POL-ACC)
*   **Control de Intrusos**: Se mantiene activo el bloqueo dinámico de **10 minutos tras 3 intentos fallidos**, neutralizando ataques de fuerza bruta en los módulos de gestión sin comprometer permanentemente el acceso legítimo.

#### 4.2 Cifrado y Protección Estratégica (CARSIL-POL-CI)
*   La cartera de clientes es el activo comercial más valioso de la empresa. Los datos sensibles se cifrarán mediante algoritmos de hash irreversibles (`bcrypt`). Las comunicaciones internas viajan siempre por protocolos de cifrado robusto.

#### 4.3 Integridad en la Gestión Comercial (CARSIL-POL-INT)
*   Toda modificación en el catálogo o facturación debe pasar por servicios validados que prevengan la inyección de datos erróneos o malintencionados, garantizando la fidelidad de los estados financieros.

#### 4.4 Seguridad Operativa de Aplicación Móvil (Web + Android)
*   La App Android forma parte integral del SGSI de CARSIL y debe cumplir controles de autenticación por rol, gestión segura de sesión y trazabilidad de eventos.
*   Las operaciones críticas (proformas, facturación, estados comerciales y stock) no podrán validarse únicamente en cliente móvil; se mantienen como validaciones centralizadas en backend y base de datos.
*   Todo acceso móvil a información sensible deberá realizarse mediante canal cifrado y bajo principio de mínimo privilegio.

---

### V. Matriz de Evaluación de Riesgos y Mitigación (CARSIL)

| Activo Crítico | Amenaza / Impacto | Riesgo Inherente | Control Técnico Implementado | Riesgo Residual |
| :--- | :--- | :--- | :--- | :--- |
| **Credenciales (AI-09)** | Fuerza Bruta | **20** (🔴) | **Bloqueo 10 min / 3 Fallos** | **4** (🟢) |
| **B.D. Clientes (AI-01)** | Inyección SQL | **20** (🔴) | Sanitización & Prepared Statements | **5** (🟢) |
| **Comprobantes (AI-04)** | Inconsistencia | **15** (🟠) | Validación de RUC y Totales | **6** (🟢) |
| **Nóminas (AI-07)** | Alteración | **15** (🟠) | Auditoría y Privilegio Mínimo | **5** (🟢) |
| **Catálogo (AI-02)** | Alteración precios | **12** (🟡) | Logs Automatizados (Triggers) | **4** (🟢) |
| **Dispositivos móviles (AI-08)** | Pérdida, robo o uso indebido | **16** (🟠) | Acceso por rol, sesión controlada y monitoreo de eventos | **6** (🟢) |

---

### VI. Modelo de Roles y Responsabilidades Corporativas

| Actor Institucional | Responsabilidad Principal en Seguridad |
| :--- | :--- |
| **Gerencia General** | Liderar la cultura de seguridad, asignar recursos económicos y aprobar normativas críticas. |
| **Comité de Ciberseguridad** | Supervisar el cumplimiento del SGSI, gestionar incidentes de alto impacto y proponer mejoras técnicas. |
| **Administrador de TI / CISO** | Implementar controles técnicos, gestionar el sistema de copias de seguridad y auditar accesos al servidor. |
| **Fuerza de Ventas y Administrativos** | Custodiar credenciales personales, reportar anomalías de inmediato y respetar la privacidad de los clientes. |
| **Usuarios de App Móvil (Campo)** | Usar dispositivos autorizados, proteger credenciales, reportar incidentes móviles y cumplir las restricciones de rol. |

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
