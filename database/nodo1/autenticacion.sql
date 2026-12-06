BEGIN;

-- CREAR ESQUEMA DE AUTENTICACION

CREATE SCHEMA auth_refacciones
AUTHORIZATION ref_dev_admin;

-- TABLA DE ROLES

CREATE TABLE auth_refacciones.roles (
    id_rol INTEGER PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE,
    descripcion TEXT,
    CONSTRAINT chk_roles_nombre
        CHECK (nombre IN ('ADMINISTRADOR', 'EMPLEADO'))
);

-- TABLA DE USUARIOS

CREATE TABLE auth_refacciones.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_completo VARCHAR(120) NOT NULL,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    id_rol INTEGER NOT NULL,
    id_sucursal INTEGER,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_usuarios_roles
        FOREIGN KEY (id_rol)
        REFERENCES auth_refacciones.roles(id_rol),

    CONSTRAINT fk_usuarios_sucursales
        FOREIGN KEY (id_sucursal)
        REFERENCES public.sucursales(id_sucursal),

    CONSTRAINT chk_usuarios_rol_sucursal
        CHECK (
            (id_rol = 1 AND id_sucursal IS NULL)
            OR
            (id_rol = 2 AND id_sucursal IS NOT NULL)
        ),

    CONSTRAINT chk_usuarios_nombre
        CHECK (LENGTH(TRIM(nombre_completo)) > 0),

    CONSTRAINT chk_usuarios_usuario
        CHECK (usuario ~ '^[a-z0-9_]{3,50}$'),

    CONSTRAINT chk_usuarios_password
        CHECK (LENGTH(password_hash) > 0)
);

-- REGISTRAR ROLES

INSERT INTO auth_refacciones.roles
(id_rol, nombre, descripcion)
VALUES
(1, 'ADMINISTRADOR', 'Acceso completo al sistema'),
(2, 'EMPLEADO', 'Acceso limitado a su sucursal');

-- INDICES

CREATE INDEX idx_usuarios_rol
ON auth_refacciones.usuarios(id_rol);

CREATE INDEX idx_usuarios_sucursal
ON auth_refacciones.usuarios(id_sucursal);

-- PERMISOS INICIALES

REVOKE ALL ON SCHEMA auth_refacciones FROM PUBLIC;

GRANT USAGE ON SCHEMA auth_refacciones
TO ref_dev_app;

GRANT SELECT ON auth_refacciones.roles
TO ref_dev_app;

GRANT SELECT ON auth_refacciones.usuarios
TO ref_dev_app;

COMMIT;
