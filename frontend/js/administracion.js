const salida = document.getElementById("resultadoAdmin");
const estado = document.getElementById("estadoAdmin");
const titulo = document.getElementById("tituloAdmin");

function tabla(datos) {
    if (!datos.length) return;

    const columnas = Object.keys(datos[0]);
    const t = document.createElement("table");
    const h = t.createTHead().insertRow();

    columnas.forEach(c => {
        const th = document.createElement("th");
        th.textContent = c.replaceAll("_"," ").toUpperCase();
        h.appendChild(th);
    });

    const cuerpo = t.createTBody();

    datos.forEach(d => {
        const fila = cuerpo.insertRow();
        columnas.forEach(c => {
            fila.insertCell().textContent = d[c] ?? "-";
        });
    });

    salida.appendChild(t);
}

async function consultar(ruta) {
    const r = await fetch("/api/administracion/" + ruta);
    if (r.status === 401) {
        location.replace("/");
        throw new Error("Sesion requerida");
    }
    if (!r.ok) throw new Error("Acceso no disponible");
    return r.json();
}

async function cargar(tipo) {
    salida.replaceChildren();
    estado.textContent = "Consultando...";

    try {
        if (tipo === "replicacion") {
            titulo.textContent = "Replicacion de catalogos";

            const d = await consultar("replicacion");

            estado.textContent = d.sincronizados
                ? "Catalogos sincronizados en los tres nodos"
                : "Existen diferencias o nodos desconectados";

            estado.style.color = d.sincronizados
                ? "#15803d" : "#b45309";

            tabla(d.nodos.flatMap(n =>
                n.datos.map(x => ({
                    sucursal:n.sucursal,
                    tabla:x.tabla,
                    registros:x.registros,
                    huella:x.huella
                }))
            ));
        }

        if (tipo === "respaldos") {
            titulo.textContent = "Respaldos de bases de datos";
            estado.style.color = "#334155";
            estado.textContent =
                "Registro de respaldos generados el 6 de diciembre de 2026";

            tabla([
                {sucursal:"Villahermosa",archivo:"nodo_1.dump",bytes:60354},
                {sucursal:"Villahermosa",archivo:"nodo_1.sql",bytes:60011},
                {sucursal:"Teapa",archivo:"nodo_2.dump",bytes:45052},
                {sucursal:"Teapa",archivo:"nodo_2.sql",bytes:40003},
                {sucursal:"Tacotalpa",archivo:"nodo_3.dump",bytes:44856},
                {sucursal:"Tacotalpa",archivo:"nodo_3.sql",bytes:38209}
            ]);
        }

        if (tipo === "migracion") {
            titulo.textContent = "Migracion de bases de datos";
            estado.style.color = "#334155";

            estado.textContent =
    "Migracion Teapa - Tacotalpa: 10 de 10 tablas validadas correctamente.";

estado.style.color = "#15803d";

tabla([
    {tabla:"Categorias",origen:6,destino:6,resultado:"Correcto"},
    {tabla:"Clientes",origen:4,destino:4,resultado:"Correcto"},
    {tabla:"Vehiculos",origen:3,destino:3,resultado:"Correcto"},
    {tabla:"Proveedores",origen:7,destino:7,resultado:"Correcto"},
    {tabla:"Refacciones",origen:8,destino:8,resultado:"Correcto"},
    {tabla:"Inventarios",origen:8,destino:8,resultado:"Correcto"},
    {tabla:"Pedidos",origen:4,destino:4,resultado:"Correcto"},
    {tabla:"Ventas",origen:4,destino:4,resultado:"Correcto"},
    {tabla:"Detalle venta",origen:5,destino:5,resultado:"Correcto"},
    {tabla:"Sucursales",origen:3,destino:3,resultado:"Correcto"}
]);

const h = document.createElement("h3");
h.textContent = "Restricciones restauradas";
salida.appendChild(h);

tabla([
    {restriccion:"CHECK",cantidad:53},
    {restriccion:"FOREIGN KEY",cantidad:13},
    {restriccion:"PRIMARY KEY",cantidad:10},
    {restriccion:"UNIQUE",cantidad:4}
]);

const p = document.createElement("p");
p.textContent = "Evidencia historica del 06/12/2026. Restauracion en una base temporal mediante pg_dump y pg_restore.";
salida.appendChild(p);
        }
} catch(e) {
        estado.textContent = e.message;
    }
}

document.querySelectorAll("[data-tipo]").forEach(b => {
    b.onclick = () => cargar(b.dataset.tipo);
});

cargar("replicacion");