const nombres = {
    inventario: "Inventario global",
    ventas: "Ventas e ingresos por sucursal",
    productos: "Refacciones mas vendidas",
    pedidos: "Pedidos pendientes",
    stock: "Inventario con existencias bajas"
};

let solicitud = 0;

async function cargar(tipo) {
    const actual = ++solicitud;
    const estado = document.getElementById("estado");
    const contenedor = document.getElementById("resultados");

    document.getElementById("titulo").textContent = nombres[tipo];

    document.querySelectorAll("button[data-tipo]").forEach(b => {
        b.classList.toggle("activo", b.dataset.tipo === tipo);
    });

    estado.className = "";
    estado.textContent = "Consultando los tres nodos...";
    contenedor.replaceChildren();

    try {
        const respuesta = await fetch("/api/consultas/" + tipo);

        if (actual !== solicitud) return;

        if (respuesta.status === 401) {
            location.href = "../index.html";
            return;
        }

        if (respuesta.status === 403) {
            throw new Error("No tienes permisos para este modulo");
        }

        const resultado = await respuesta.json();

        const nodos = document.getElementById("nodos");
        nodos.replaceChildren();

        for (const nodo of resultado.nodos) {
            const tarjeta = document.createElement("div");
            tarjeta.className = "nodo";

            const nombre = document.createElement("h3");
            nombre.textContent = nodo.sucursal;

            const indicador = document.createElement("strong");
            indicador.className = nodo.conectado ? "verde" : "rojo";
            indicador.textContent = nodo.conectado
                ? "Conectado" : "Desconectado";

            tarjeta.append(nombre, indicador);
            nodos.appendChild(tarjeta);
        }

        estado.textContent = resultado.completo
            ? "Consulta completa: 3 de 3 nodos."
            : "Consulta parcial: hay nodos no disponibles.";

        estado.className = resultado.completo ? "verde" : "aviso";

        if (!resultado.datos.length) {
            contenedor.textContent = "No hay registros disponibles.";
            return;
        }

        const columnas = Object.keys(resultado.datos[0]);
        const tabla = document.createElement("table");
        const encabezado = tabla.createTHead().insertRow();

        for (const columna of columnas) {
            const th = document.createElement("th");
            th.textContent = columna.replaceAll("_"," ").toUpperCase();
            encabezado.appendChild(th);
        }

        const cuerpo = tabla.createTBody();

        for (const registro of resultado.datos) {
            const fila = cuerpo.insertRow();

            for (const columna of columnas) {
                fila.insertCell().textContent = registro[columna] ?? "";
            }
        }

        contenedor.appendChild(tabla);

    } catch(error) {
        estado.className = "rojo";
        estado.textContent = error.message;
    }
}

document.querySelectorAll("button[data-tipo]").forEach(b => {
    b.addEventListener("click", () => cargar(b.dataset.tipo));
});

cargar("inventario");