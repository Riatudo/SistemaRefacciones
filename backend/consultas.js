const express = require("express");
const { nodo1, nodo2, nodo3 } = require("./db");
const { permitirRoles } = require("./middlewarePermisos");

const router = express.Router();

router.use(permitirRoles("ADMINISTRADOR", "AUDITOR"));

const nodos = [
    { nombre: "Villahermosa", db: nodo1 },
    { nombre: "Teapa", db: nodo2 },
    { nombre: "Tacotalpa", db: nodo3 }
];

const consultas = {
    inventario: `
        SELECT r.nombre AS refaccion,
               i.existencia,
               i.stock_minimo,
               r.precio
        FROM public.inventarios i
        JOIN public.refacciones r USING(id_refaccion)
        ORDER BY r.nombre
    `,

    ventas: `
        SELECT COUNT(*)::int AS ventas,
               COALESCE(SUM(total),0) AS ingresos
        FROM public.ventas
    `,

    productos: `
        SELECT r.nombre AS refaccion,
               SUM(d.cantidad)::int AS unidades,
               SUM(d.subtotal) AS ingresos
        FROM public.detalle_venta d
        JOIN public.refacciones r USING(id_refaccion)
        GROUP BY r.id_refaccion, r.nombre
        ORDER BY unidades DESC
    `,

    pedidos: `
        SELECT p.id_pedido,
               r.nombre AS refaccion,
               pr.nombre AS proveedor,
               p.cantidad,
               p.estado
        FROM public.pedidos p
        JOIN public.refacciones r USING(id_refaccion)
        JOIN public.proveedores pr USING(id_proveedor)
        WHERE p.estado IN ('PENDIENTE','SOLICITADO')
        ORDER BY p.id_pedido
    `,

    stock: `
        SELECT r.nombre AS refaccion,
               i.existencia,
               i.stock_minimo,
               i.stock_minimo-i.existencia AS faltante
        FROM public.inventarios i
        JOIN public.refacciones r USING(id_refaccion)
        WHERE i.existencia <= i.stock_minimo
        ORDER BY i.existencia
    `
};

router.get("/:tipo", async (req, res) => {
    const tipo = req.params.tipo;

    if (!Object.prototype.hasOwnProperty.call(consultas,tipo)) {
        return res.status(400).json({
            mensaje: "Consulta no valida"
        });
    }

    const resultados = await Promise.all(
        nodos.map(async nodo => {
            try {
                const resultado = await nodo.db.query({
                    text: consultas[tipo],
                    query_timeout: 5000
                });

                return {
                    sucursal: nodo.nombre,
                    conectado: true,
                    datos: resultado.rows
                };
            } catch (error) {
                return {
                    sucursal: nodo.nombre,
                    conectado: false,
                    datos: []
                };
            }
        })
    );

    let datos = resultados.flatMap(n =>
        n.datos.map(fila => ({
            sucursal: n.sucursal,
            ...fila
        }))
    );

    if (tipo === "productos") {
        const acumulado = new Map();

        for (const fila of datos) {
            const actual = acumulado.get(fila.refaccion) || {
                refaccion: fila.refaccion,
                unidades: 0,
                ingresos: 0
            };

            actual.unidades += Number(fila.unidades);
            actual.ingresos += Number(fila.ingresos);

            acumulado.set(fila.refaccion, actual);
        }

        datos = [...acumulado.values()]
            .sort((a,b) => b.unidades-a.unidades);
    }

    const conectados = resultados.filter(n => n.conectado).length;

    res.status(conectados ? 200 : 503).json({
        consulta: tipo,
        completo: conectados === 3,
        nodos: resultados.map(n => ({
            sucursal: n.sucursal,
            conectado: n.conectado
        })),
        datos
    });
});

module.exports = router;