BEGIN;
CREATE TABLE IF NOT EXISTS auth_refacciones.accesos (
 id_acceso bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 fecha timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 usuario varchar(50) NOT NULL,
 evento varchar(30) NOT NULL CHECK (evento IN ('LOGIN_OK','LOGIN_FALLIDO','LOGOUT','USUARIO_CREADO','USUARIO_EDITADO','PASSWORD_CAMBIADO')),
 detalle text
);
REVOKE ALL ON auth_refacciones.accesos FROM PUBLIC;
GRANT SELECT, INSERT ON auth_refacciones.accesos TO ref_dev_app;
GRANT USAGE ON SEQUENCE auth_refacciones.accesos_id_acceso_seq TO ref_dev_app;
GRANT INSERT (nombre_completo,usuario,password_hash,id_rol,id_sucursal,activo), UPDATE (nombre_completo,id_rol,id_sucursal,activo,password_hash) ON auth_refacciones.usuarios TO ref_dev_app;
GRANT USAGE ON SEQUENCE auth_refacciones.usuarios_id_usuario_seq TO ref_dev_app;
COMMIT;
