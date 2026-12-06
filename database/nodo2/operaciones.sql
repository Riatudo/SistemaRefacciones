BEGIN;

-- INVENTARIOS TEAPA

INSERT INTO public.inventarios
(id_inventario, id_sucursal, id_refaccion, existencia, stock_minimo)
VALUES
(201, 2, 1, 18, 5),
(202, 2, 2, 25, 10),
(203, 2, 3, 35, 10),
(204, 2, 4, 2, 5),
(205, 2, 5, 12, 5),
(206, 2, 6, 3, 5),
(207, 2, 7, 0, 5);

-- VENTAS TEAPA

INSERT INTO public.ventas
(id_venta, id_sucursal, id_cliente, id_vehiculo, fecha, total)
VALUES
(201, 2, 201, 201, CURRENT_TIMESTAMP - INTERVAL '2 days', 540.00),
(202, 2, 202, 202, CURRENT_TIMESTAMP - INTERVAL '1 day', 1090.00);

-- DETALLES DE VENTAS

INSERT INTO public.detalle_venta
(id_detalle, id_venta, id_refaccion, cantidad, precio_unitario, subtotal)
VALUES
(201, 201, 2, 3, 180.00, 540.00),
(202, 202, 1, 1, 850.00, 850.00),
(203, 202, 3, 2, 120.00, 240.00);

-- PEDIDOS TEAPA

INSERT INTO public.pedidos
(id_pedido, id_sucursal, id_proveedor, id_refaccion, cantidad, fecha, estado)
VALUES
(201, 2, 2, 3, 35, CURRENT_TIMESTAMP, 'RECIBIDO'),
(202, 2, 3, 4, 10, CURRENT_TIMESTAMP, 'SOLICITADO'),
(203, 2, 2, 7, 15, CURRENT_TIMESTAMP, 'PENDIENTE');

COMMIT;
