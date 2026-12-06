BEGIN;

-- CATEGORIAS

SELECT setval(
    'public.categorias_id_categoria_seq',
    (SELECT MAX(id_categoria) FROM public.categorias),
    true
);

-- CLIENTES

SELECT setval(
    'public.clientes_id_cliente_seq',
    (SELECT MAX(id_cliente) FROM public.clientes),
    true
);

-- DETALLES DE VENTA

SELECT setval(
    'public.detalle_venta_id_detalle_seq',
    (SELECT MAX(id_detalle) FROM public.detalle_venta),
    true
);

-- INVENTARIOS

SELECT setval(
    'public.inventarios_id_inventario_seq',
    (SELECT MAX(id_inventario) FROM public.inventarios),
    true
);

-- PEDIDOS

SELECT setval(
    'public.pedidos_id_pedido_seq',
    GREATEST(
        (SELECT MAX(id_pedido) FROM public.pedidos),
        199
    ),
    true
);

-- PROVEEDORES

SELECT setval(
    'public.proveedores_id_proveedor_seq',
    (SELECT MAX(id_proveedor) FROM public.proveedores),
    true
);

-- REFACCIONES

SELECT setval(
    'public.refacciones_id_refaccion_seq',
    (SELECT MAX(id_refaccion) FROM public.refacciones),
    true
);

-- SUCURSALES

SELECT setval(
    'public.sucursales_id_sucursal_seq',
    (SELECT MAX(id_sucursal) FROM public.sucursales),
    true
);

-- VEHICULOS

SELECT setval(
    'public.vehiculos_id_vehiculo_seq',
    (SELECT MAX(id_vehiculo) FROM public.vehiculos),
    true
);

-- VENTAS

SELECT setval(
    'public.ventas_id_venta_seq',
    (SELECT MAX(id_venta) FROM public.ventas),
    true
);

-- EVENTOS DE AUDITORIA

SELECT setval(
    'auditoria_refacciones.eventos_id_evento_seq',
    (SELECT MAX(id_evento)
     FROM auditoria_refacciones.eventos),
    true
);

COMMIT;
