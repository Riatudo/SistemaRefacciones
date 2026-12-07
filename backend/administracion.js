const express = require("express");
const { nodo1, nodo2, nodo3 } = require("./db");
const { permitirRoles } = require("./middlewarePermisos");

const router = express.Router();

router.use(permitirRoles("ADMINISTRADOR", "AUDITOR"));

router.get("/replicacion", async (req, res) => {
    const nodos = [
        ["Villahermosa", nodo1],
        ["Teapa", nodo2],
        ["Tacotalpa", nodo3]
    ];

    const resultados = await Promise.all(
        nodos.map(async ([sucursal, db]) => {
            try {
                const datos = [];

                for (const [tabla, id] of [
                    ["categorias", "id_categoria"],
                    ["proveedores", "id_proveedor"],
                    ["refacciones", "id_refaccion"]
                ]) {
                    const r = await db.query(`
                        SELECT COUNT(*)::int AS registros,
                        md5(string_agg(row_to_json(t)::text, ',' ORDER BY ${id})) AS huella
                        FROM public.${tabla} t
                    `);

                    datos.push({
                        tabla,
                        ...r.rows[0]
                    });
                }

                return { sucursal, conectado: true, datos };
            } catch {
                return { sucursal, conectado: false, datos: [] };
            }
        })
    );

    const sincronizados =
        resultados.every(n => n.conectado) &&
        resultados.every(n =>
            JSON.stringify(n.datos) ===
            JSON.stringify(resultados[0].datos)
        );

    res.json({
        sincronizados,
        nodos: resultados
    });
});

router.get("/estado", async (req, res) => {
    const nodos = [
        ["Villahermosa", nodo1],
        ["Teapa", nodo2],
        ["Tacotalpa", nodo3]
    ];

    const datos = await Promise.all(
        nodos.map(async ([sucursal, db]) => {
            try {
                const r = await db.query(`
                    SELECT current_database() AS base,
                    pg_database_size(current_database()) AS bytes,
                    pg_is_in_recovery() AS recuperacion
                `);

                return {
                    sucursal,
                    estado: "Conectado",
                    ...r.rows[0]
                };
            } catch {
                return {
                    sucursal,
                    estado: "Desconectado"
                };
            }
        })
    );

    res.json(datos);
});

module.exports = router;