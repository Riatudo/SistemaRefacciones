const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const { nodo1, nodo2, nodo3 } = require("./db");
const { permitirRoles } = require("./middlewarePermisos");

const {
    Cliente, Proveedor, Venta, Pedido,
    RepositorioClientes
} = require("./modelos/entidades");

const router = express.Router();

router.use(permitirRoles("ADMINISTRADOR", "AUDITOR"));

router.get("/objetos", async (req,res) => {
    try {
        const repositorio = new RepositorioClientes(nodo2);
        const clientes = await repositorio.listar();

        const personas = [
            new Cliente(1,"Cliente demostracion","demo@example.com"),
            new Proveedor(2,"Proveedor demostracion","0000000000")
        ];

        const movimientos = [
            new Venta(1,3),
            new Pedido(2,5)
        ];

        res.json({
            clientes: clientes.map(c => c.toJSON()),
            polimorfismo_personas: personas.map(p => p.resumen()),
            polimorfismo_movimientos: movimientos.map(m => ({
                tipo: m.constructor.name,
                impacto: m.impacto()
            }))
        });
    } catch(error) {
        res.status(503).json({
            mensaje:"No se pudo consultar la persistencia"
        });
    }
});

router.get("/multibase/:tipo", async (req,res) => {
    const tipo = req.params.tipo;

    if (!["entregas","descuentos","reposicion"].includes(tipo)) {
        return res.status(400).json({
            mensaje:"Reporte no valido"
        });
    }

    try {
        const externo = JSON.parse(
            await fs.readFile(
                path.join(__dirname,"datos","proveedores_externos.json"),
                "utf8"
            )
        );

        if (!Array.isArray(externo) || externo.some(x =>
            !Number.isInteger(x.id_proveedor) ||
            !Number.isFinite(x.entrega_dias) ||
            !Number.isFinite(x.descuento) ||
            x.entrega_dias < 0 ||
            x.descuento < 0 || x.descuento > 100
        )) {
            throw new Error("Fuente externa invalida");
        }

        const mapa = new Map(
            externo.map(x => [x.id_proveedor,x])
        );

        let datos = [];

        if (tipo === "entregas") {
            const r = await nodo1.query(
                "SELECT id_proveedor,nombre FROM public.proveedores"
            );

            datos = r.rows.map(p => ({
                proveedor:p.nombre,
                entrega_dias:mapa.get(p.id_proveedor)?.entrega_dias ?? null
            }));
        }

        if (tipo === "descuentos") {
            const r = await nodo1.query(
                `SELECT nombre,precio,id_proveedor
                 FROM public.refacciones`
            );

            datos = r.rows.map(p => {
                const descuento = mapa.get(p.id_proveedor)?.descuento;

                return {
                    refaccion:p.nombre,
                    precio:p.precio,
                    descuento:descuento ?? null,
                    precio_estimado:descuento == null
                        ? null
                        : (Number(p.precio)*(1-descuento/100)).toFixed(2)
                };
            });
        }

        if (tipo === "reposicion") {
            const nodos = [
                ["Villahermosa",nodo1],
                ["Teapa",nodo2],
                ["Tacotalpa",nodo3]
            ];

            const resultados = await Promise.all(
                nodos.map(async ([sucursal,db]) => {
                    const r = await db.query(`
                        SELECT r.nombre,r.id_proveedor,
                               i.existencia,i.stock_minimo
                        FROM public.inventarios i
                        JOIN public.refacciones r USING(id_refaccion)
                        WHERE i.existencia < i.stock_minimo
                    `);

                    return r.rows.map(p => ({
                        sucursal,
                        refaccion:p.nombre,
                        existencia:p.existencia,
                        faltante:p.stock_minimo-p.existencia,
                        entrega_dias:mapa.get(p.id_proveedor)?.entrega_dias ?? null
                    }));
                })
            );

            datos = resultados.flat();
        }

        res.json({
            fuentes:["PostgreSQL","JSON externo de demostracion"],
            datos
        });

    } catch(error) {
        res.status(503).json({
            mensaje:"Fuente de datos no disponible o invalida"
        });
    }
});

module.exports = router;