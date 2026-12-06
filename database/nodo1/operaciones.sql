BEGIN;

-- INVENTARIOS VILLAHERMOSA

INSERT INTO public.inventarios
(id_inventario, id_sucursal, id_refaccion, existencia, stock_minimo)
VALUES
(101, 1, 1, 25, 5),
(102, 1, 2, 40, 10),
(103, 1, 3, 30, 10),
(104, 1, 4, 3, 5),
(105, 1, 5, 15, 5),
(106, 1, 6, 0, 5),
(107, 1, 7, 4, 5);

-- VENTAS VILLAHERMOSA

INSERT INTO public.ventas
(id_venta, id_sucursal, id_cliente, id_vehiculo, fecha, total)
VALUES
(101, 1, 101, 101, CURRENT_TIMESTAMP - INTERVAL '3 days', 1880.00),
(102, 1, 102, 102, CURRENT_TIMESTAMP - INTERVAL '2 days', 950.00),
(103, 1, 103, 103, CURRENT_TIMESTAMP - INTERVAL '1 day', 640.00);

-- DETALLES DE VENTAS

INSERT INTO public.detalle_venta
(id_detalle, id_venta, id_refaccion, cantidad, precio_unitario, subtotal)
VALUES
(101, 101, 1, 2, 850.00, 1700.00),
(102, 101, 2, 1, 180.00, 180.00),
(103, 102, 5, 1, 950.00, 950.00),
(104, 103, 6, 1, 400.00, 400.00),
(105, 103, 3, 2, 120.00, 240.00);

-- PEDIDOS VILLAHERMOSA

INSERT INTO public.pedidos
(id_pedido, id_sucursal, id_proveedor, id_refaccion, cantidad, fecha, estado)
VALUES
(101, 1, 1, 1, 20, CURRENT_TIMESTAMP, 'PENDIENTE'),
(102, 1, 2, 2, 30, CURRENT_TIMESTAMP, 'SOLICITADO'),
(103, 1, 3, 4, 10, CURRENT_TIMESTAMP, 'RECIBIDO'),
(104, 1, 1, 5, 15, CURRENT_TIMESTAMP, 'CANCELADO'),
(105, 1, 2, 6, 25, CURRENT_TIMESTAMP, 'PENDIENTE');

COMMIT;
