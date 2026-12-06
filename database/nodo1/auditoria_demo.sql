BEGIN;

-- AUMENTAR EXISTENCIA TEMPORALMENTE

UPDATE public.inventarios
SET existencia = existencia + 5
WHERE id_inventario = 101;

-- RESTABLECER EXISTENCIA ORIGINAL

UPDATE public.inventarios
SET existencia = existencia - 5
WHERE id_inventario = 101;

-- REGISTRAR PEDIDO TEMPORAL

INSERT INTO public.pedidos
(id_pedido, id_sucursal, id_proveedor, id_refaccion, cantidad, fecha, estado)
VALUES
(199, 1, 1, 1, 10, CURRENT_TIMESTAMP, 'PENDIENTE');

-- ACTUALIZAR PEDIDO TEMPORAL

UPDATE public.pedidos
SET estado = 'CANCELADO'
WHERE id_pedido = 199;

-- ELIMINAR PEDIDO TEMPORAL

DELETE FROM public.pedidos
WHERE id_pedido = 199;

COMMIT;
