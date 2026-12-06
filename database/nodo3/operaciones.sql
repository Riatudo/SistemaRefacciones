BEGIN;

-- INVENTARIOS TACOTALPA

INSERT INTO public.inventarios
(id_inventario, id_sucursal, id_refaccion, existencia, stock_minimo)
VALUES
(301, 3, 1, 15, 5),
(302, 3, 2, 20, 10),
(303, 3, 3, 8, 10),
(304, 3, 4, 1, 5),
(305, 3, 5, 10, 5),
(306, 3, 6, 0, 5),
(307, 3, 7, 3, 5);

-- VENTAS TACOTALPA

INSERT INTO public.ventas
(id_venta, id_sucursal, id_cliente, id_vehiculo, fecha, total)
VALUES
(301, 3, 301, 301, CURRENT_TIMESTAMP - INTERVAL '2 days', 1450.00),
(302, 3, 302, 302, CURRENT_TIMESTAMP - INTERVAL '1 day', 1150.00);

-- DETALLES DE VENTAS

INSERT INTO public.detalle_venta
(id_detalle, id_venta, id_refaccion, cantidad, precio_unitario, subtotal)
VALUES
(301, 301, 4, 1, 1450.00, 1450.00),
(302, 302, 7, 1, 750.00, 750.00),
(303, 302, 6, 1, 400.00, 400.00);

-- PEDIDOS TACOTALPA

INSERT INTO public.pedidos
(id_pedido, id_sucursal, id_proveedor, id_refaccion, cantidad, fecha, estado)
VALUES
(301, 3, 1, 1, 15, CURRENT_TIMESTAMP, 'PENDIENTE'),
(302, 3, 2, 6, 20, CURRENT_TIMESTAMP, 'CANCELADO');

COMMIT;
