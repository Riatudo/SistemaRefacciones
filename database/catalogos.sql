BEGIN;

-- SUCURSALES DE DEMOSTRACION

INSERT INTO public.sucursales
(id_sucursal, nombre, direccion, telefono)
VALUES
(1, 'Villahermosa', 'Direccion demostrativa Villahermosa', NULL),
(2, 'Teapa', 'Direccion demostrativa Teapa', NULL),
(3, 'Tacotalpa', 'Direccion demostrativa Tacotalpa', NULL);

-- CATEGORIAS

INSERT INTO public.categorias
(id_categoria, nombre, descripcion)
VALUES
(1, 'Frenos', 'Componentes del sistema de frenado'),
(2, 'Motor', 'Componentes del motor'),
(3, 'Suspension', 'Componentes de suspension'),
(4, 'Sistema electrico', 'Componentes electricos del vehiculo'),
(5, 'Transmision', 'Componentes del sistema de transmision');

-- PROVEEDORES FICTICIOS

INSERT INTO public.proveedores
(id_proveedor, nombre, telefono, correo)
VALUES
(1, 'Proveedor Demo Frenos', NULL, 'frenos@example.com'),
(2, 'Proveedor Demo Motor', NULL, 'motor@example.com'),
(3, 'Proveedor Demo Suspension', NULL, 'suspension@example.com'),
(4, 'Proveedor Demo Electrico', NULL, 'electrico@example.com'),
(5, 'Proveedor Demo Transmision', NULL, 'transmision@example.com'),
(6, 'Proveedor Demo General', NULL, 'general@example.com');

-- REFACCIONES

INSERT INTO public.refacciones
(id_refaccion, id_categoria, id_proveedor, nombre, descripcion, precio)
VALUES
(1, 1, 1, 'Balatas delanteras', 'Juego de balatas', 850.00),
(2, 2, 2, 'Filtro de aceite', 'Filtro para motor', 180.00),
(3, 2, 2, 'Bujia', 'Bujia de encendido', 120.00),
(4, 3, 3, 'Amortiguador', 'Amortiguador delantero', 1450.00),
(5, 1, 1, 'Disco de freno', 'Disco de frenado', 950.00),
(6, 2, 2, 'Filtro de aire', 'Filtro de aire para motor', 400.00),
(7, 2, 2, 'Bomba de agua', 'Bomba de refrigeracion', 750.00);

COMMIT;
