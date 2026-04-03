-- Script para agregar columnas de seguimiento de intentos de login
USE DBVENTASDEMO;

ALTER TABLE USUARIO 
ADD COLUMN IntentosFallidos INT DEFAULT 0,
ADD COLUMN UltimoIntentoFallido DATETIME NULL;

-- Nota: Si el usuario ya existe y se quiere resetear a todos:
-- UPDATE USUARIO SET IntentosFallidos = 0;
