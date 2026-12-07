const salida = document.getElementById("resultados");
const estado = document.getElementById("estado");

function tabla(titulo,datos) {
    const h = document.createElement("h3");
    h.textContent = titulo;
    salida.appendChild(h);

    if (!datos.length) {
        const p = document.createElement("p");
        p.textContent = "Sin registros";
        salida.appendChild(p);
        return;
    }

    const filas = datos.map(x =>
        typeof x === "string" ? {resultado:x} : x
    );

    const columnas = Object.keys(filas[0]);
    const t = document.createElement("table");
    const encabezado = t.createTHead().insertRow();

    columnas.forEach(c => {
        const th = document.createElement("th");
        th.textContent = c.replaceAll("_"," ").toUpperCase();
        encabezado.appendChild(th);
    });

    const cuerpo = t.createTBody();

    filas.forEach(f => {
        const fila = cuerpo.insertRow();

        columnas.forEach(c => {
            fila.insertCell().textContent = f[c] ?? "Sin dato externo";
        });
    });

    salida.appendChild(t);
}

async function cargar(ruta) {
    salida.replaceChildren();
    estado.textContent = "Consultando...";

    try {
        const r = await fetch("/api/integracion/"+ruta);
        const d = await r.json();

        if (!r.ok) {
            throw new Error(d.mensaje || "Acceso no autorizado");
        }

        if (ruta === "objetos") {
            estado.textContent = "Persistencia PostgreSQL";
            tabla("Clientes recuperados como objetos",d.clientes);
            tabla("Polimorfismo de personas",d.polimorfismo_personas);
            tabla("Polimorfismo de movimientos",d.polimorfismo_movimientos);
        } else {
            estado.textContent = d.fuentes.join(" + ");
            tabla("Reporte combinado",d.datos);
        }
    } catch(e) {
        estado.textContent = e.message;
    }
}

document.querySelectorAll("[data-ruta]").forEach(b => {
    b.onclick = () => cargar(b.dataset.ruta);
});

cargar(new URLSearchParams(location.search).get("modulo") === "multibase" ? "multibase/entregas" : "objetos");