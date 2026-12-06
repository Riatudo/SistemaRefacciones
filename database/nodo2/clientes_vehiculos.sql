BEGIN;

-- CLIENTES DEMO TEAPA

INSERT INTO public.clientes
(id_cliente, nombre, apellido, correo, telefono)
VALUES
(201, 'Luis', 'Demo Garcia', 'cliente201@example.com', NULL),
(202, 'Ana', 'Demo Torres', 'cliente202@example.com', NULL),
(203, 'Miguel', 'Demo Ramirez', 'cliente203@example.com', NULL);

-- VEHICULOS DEMO TEAPA

INSERT INTO public.vehiculos
(id_vehiculo, id_cliente, modelo, marca, anio, placa)
VALUES
(201, 201, 'Jetta', 'Volkswagen', 2019, 'DEMO-201'),
(202, 202, 'Civic', 'Honda', 2023, 'DEMO-202'),
(203, 203, 'Rio', 'Kia', 2021, 'DEMO-203');

COMMIT;
