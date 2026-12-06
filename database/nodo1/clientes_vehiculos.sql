BEGIN;

-- CLIENTES DEMO VILLAHERMOSA

INSERT INTO public.clientes
(id_cliente, nombre, apellido, correo, telefono)
VALUES
(101, 'Carlos', 'Demo Martinez', 'cliente101@example.com', NULL),
(102, 'Maria', 'Demo Lopez', 'cliente102@example.com', NULL),
(103, 'Jorge', 'Demo Hernandez', 'cliente103@example.com', NULL);

-- VEHICULOS DEMO VILLAHERMOSA

INSERT INTO public.vehiculos
(id_vehiculo, id_cliente, modelo, marca, anio, placa)
VALUES
(101, 101, 'Versa', 'Nissan', 2020, 'DEMO-101'),
(102, 102, 'Aveo', 'Chevrolet', 2022, 'DEMO-102'),
(103, 103, 'Corolla', 'Toyota', 2021, 'DEMO-103');

COMMIT;
