
BEGIN;

-- Crear tabla para almacenar las sesiones
CREATE TABLE auth_refacciones.sesiones (
    sid VARCHAR NOT NULL,
    sess JSON NOT NULL,
    expire TIMESTAMP(6) NOT NULL,

    CONSTRAINT sesiones_pkey PRIMARY KEY (sid)
);

-- Indice para localizar sesiones expiradas
CREATE INDEX idx_sesiones_expire
ON auth_refacciones.sesiones (expire);

-- Restringir acceso publico
REVOKE ALL ON TABLE auth_refacciones.sesiones
FROM PUBLIC;

-- Permisos necesarios para el backend
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE auth_refacciones.sesiones
TO ref_dev_app;

COMMIT;

