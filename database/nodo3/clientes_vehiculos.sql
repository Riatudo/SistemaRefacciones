BEGIN;

-- CLIENTES DEMO TACOTALPA

INSERT INTO public.clientes
(id_cliente, nombre, apellido, correo, telefono)
VALUES
(301, 'Pedro', 'Demo Sanchez', 'cliente301@example.com', NULL),
(302, 'Laura', 'Demo Morales', 'cliente302@example.com', NULL),
(303, 'Daniel', 'Demo Perez', 'cliente303@example.com', NULL);

-- VEHICULOS DEMO TACOTALPA

INSERT INTO public.vehiculos
(id_vehiculo, id_cliente, modelo, marca, anio, placa)
VALUES
(301, 301, 'Sentra', 'Nissan', 2022, 'DEMO-301'),
(302, 302, 'Onix', 'Chevrolet', 2023, 'DEMO-302'),
(303, 303, 'Hilux', 'Toyota', 2020, 'DEMO-303');

COMMIT;
