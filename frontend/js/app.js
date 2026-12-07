(async function iniciarAplicacion() {
  const respuestaSesion = await window.fetch("/api/auth/me", {
    cache: "no-store",
  });
  if (!respuestaSesion.ok) {
    location.replace("/");
    return;
  }
  const { usuario: usuarioActual } = await respuestaSesion.json();
  const esAdministrador = usuarioActual.rol === "ADMINISTRADOR";
  const esAuditor = usuarioActual.rol === "AUDITOR";
  const nodosPermitidos = (esAdministrador || esAuditor)
    ? [1, 2, 3]
    : [usuarioActual.id_sucursal];
  const configuracionNodos = await window
    .fetch("/api/configuracion/nodos")
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);

  const obtenerPuerto = (id) =>
    configuracionNodos.find((n) => n.id === id)?.puerto ?? "No disponible";

  if (
    !esAdministrador && !esAuditor &&
    (!["OPERADOR", "GERENTE", "CONSULTA"].includes(usuarioActual.rol) ||
      ![1, 2, 3].includes(usuarioActual.id_sucursal))
  ) {
    location.replace("/");
    return;
  }
  const fetchOriginal = window.fetch.bind(window);
  const fetch = async (...args) => {
    const r = await fetchOriginal(...args);
    if (r.status === 401) location.replace("/");
    return r;
  };
  const ejecutarAlListo = (fn) =>
    document.readyState === "loading"
      ? document.addEventListener("DOMContentLoaded", fn)
      : fn();
  const menu = document.querySelector(".menu-lateral");
  const perfil = document.createElement("div");
  perfil.className = "perfil-sesion";
  const nombre = document.createElement("strong");
  nombre.textContent = usuarioActual.nombre_completo;
  const rol = document.createElement("p");
  rol.textContent = esAdministrador
    ? "Administrador general"
    : usuarioActual.rol + (usuarioActual.sucursal ? " - " + usuarioActual.sucursal : "");
  const salir = document.createElement("button");
  salir.type = "button";
  salir.textContent = "Cerrar sesión";
  salir.onclick = async () => {
    salir.disabled = true;
    try {
      const r = await fetchOriginal("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!r.ok) throw new Error();
      location.replace("/");
    } catch {
      alert("No se pudo cerrar sesión. Intenta nuevamente.");
      salir.disabled = false;
    }
  };
  if (esAdministrador) {
    const nav = menu?.querySelector("nav");
    if (nav && !nav.querySelector('a[href="/pages/usuarios.html"]')) {
      const a = document.createElement("a");
      a.href = "/pages/usuarios.html";
      a.innerHTML = '<i class="bi bi-person-gear"></i> Usuarios y accesos';
      if (location.pathname === a.pathname) a.classList.add("activo");
      nav.append(a);
    }
  }
  // Modulos adicionales del sistema distribuido
  if (esAdministrador || esAuditor) {
    const nav = menu?.querySelector("nav");

    if (nav) {
      const modulos = [
        ["consultas.html", "bi-search", "Consultas distribuidas"],
        ["administracion.html", "bi-hdd-stack", "Administracion de datos"],
        ["integracion.html", "bi-code-square", "Orientacion a objetos"],
        ["integracion.html?modulo=multibase", "bi-layers", "Multibase"]
      ];

      const referencia = nav.querySelector('a[href$="monitoreo.html"]');

      for (const [pagina, icono, titulo] of modulos) {
        const a = document.createElement("a");
        a.href = "/pages/" + pagina;
        a.innerHTML = `<i class="bi ${icono}"></i> ${titulo}`;

        if (location.pathname === a.pathname &&
            location.search === a.search) {
          a.classList.add("activo");
        }

        if (!nav.querySelector(`a[href="${a.getAttribute("href")}"]`)) {
          nav.insertBefore(a, referencia || null);
        }
      }
    }
  }

  perfil.append(nombre, rol, salir);
  menu?.append(perfil);
  if (!esAdministrador && !esAuditor) { document.querySelectorAll("nav a").forEach((a) => {
      if (/\/(bases-datos|monitoreo|auditoria)\.html$/.test(a.pathname))
        a.remove();
    });
    for (const id of [
      "sucursal",
      "filtroSucursal",
      "filtroSucursalVehiculo",
      "filtroSucursalInventario",
      "filtroSucursalVenta",
      "filtroSucursalPedido",
      "sucursalCliente",
      "sucursalVehiculo",
      "sucursalNuevaVenta",
      "pedidoSucursal",
    ]) {
      const select = document.getElementById(id);
      if (!select) continue;
      const valor =
        id === "sucursalCliente"
          ? usuarioActual.sucursal
          : String(usuarioActual.id_sucursal);
      for (const opt of [...select.options]) {
        if (opt.value !== valor) opt.remove();
        else opt.defaultSelected = true;
      }
      select.value = valor;
    }
  }
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  // Conexión con la API de clientes

  const buscarCliente = document.getElementById("buscarCliente");
  const tablaClientes = document.getElementById("tablaClientes");
  const filtroSucursal = document.getElementById("filtroSucursal");
  const btnNuevoCliente = document.getElementById("btnNuevoCliente");

  const API_CLIENTES = "/api/clientes";

  // Boton de eliminacion exclusivo para administradores
  function agregarBotonEliminar(celda, url, descripcion, recargar) {
    if (!esAdministrador) return;

    const boton = document.createElement("button");

    boton.type = "button";
    boton.className = "btn-eliminar";
    boton.title = "Eliminar registro";
    boton.setAttribute("aria-label", "Eliminar registro");
    boton.innerHTML = '<i class="bi bi-trash"></i>';
    boton.style.marginLeft = "8px";

    boton.addEventListener("click", async function () {
      const confirmado = window.confirm(
        `Eliminar ${descripcion}?\n\nEsta operacion no se puede deshacer.`
      );

      if (!confirmado) return;

      boton.disabled = true;

      try {
        const respuesta = await fetch(url, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json"
          },
          body: "{}"
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.mensaje || "Error al eliminar");
        }

        alert(datos.mensaje);
        await recargar();

      } catch (error) {
        alert(error.message);
      } finally {
        boton.disabled = false;
      }
    });

    celda.appendChild(boton);
  }


  const sucursales = {
    1: "Villahermosa",
    2: "Teapa",
    3: "Tacotalpa",
  };

  let clientes = [];

  // Consultar clientes desde PostgreSQL

  async function cargarClientes() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_CLIENTES}/${id}`)),
      );

      const datos = await Promise.all(
        respuestas.map((respuesta) => {
          if (!respuesta.ok) {
            throw new Error("Error al consultar clientes");
          }

          return respuesta.json();
        }),
      );

      clientes = datos.flatMap((registros, indice) =>
        registros.map((cliente) => ({
          ...cliente,
          sucursal: sucursales[nodosPermitidos[indice]],
          nodo: nodosPermitidos[indice],
        })),
      );

      mostrarClientes();
    } catch (error) {
      console.error(error);

      document.querySelector(".total-registros").textContent =
        "Error al cargar los clientes";
    }
  }

  // Mostrar clientes en la tabla

  function mostrarClientes() {
    const texto = buscarCliente.value.trim().toLowerCase();
    const sucursal = filtroSucursal.value;

    const clientesFiltrados = clientes.filter((cliente) => {
      const contenido = `
            ${cliente.id_cliente}
            ${cliente.nombre}
            ${cliente.apellido}
            ${cliente.correo || ""}
            ${cliente.telefono || ""}
            ${cliente.sucursal}
        `.toLowerCase();

      const coincideTexto = contenido.includes(texto);

      const coincideSucursal =
        sucursal === "todas" || cliente.nodo === Number(sucursal);

      return coincideTexto && coincideSucursal;
    });

    tablaClientes.innerHTML = "";

    clientesFiltrados.forEach((cliente) => {
      const fila = tablaClientes.insertRow();

      fila.insertCell().textContent = cliente.id_cliente;

      fila.insertCell().textContent = `${cliente.nombre} ${cliente.apellido}`;

      fila.insertCell().textContent = cliente.correo || "Sin registrar";

      fila.insertCell().textContent = cliente.telefono || "Sin registrar";

      fila.insertCell().textContent = cliente.sucursal;

      const celdaAcciones = fila.insertCell();

      const botonEditar = document.createElement("button");

      botonEditar.className = "btn-editar";
      botonEditar.type = "button";
      botonEditar.disabled = false;
      botonEditar.setAttribute("aria-label", "Editar cliente");

      botonEditar.dataset.id = cliente.id_cliente;
      botonEditar.dataset.nodo = cliente.nodo;

      botonEditar.innerHTML = `
  <i class="bi bi-pencil-square"></i>
`;

      celdaAcciones.appendChild(botonEditar);

      agregarBotonEliminar(
        celdaAcciones,
        `${API_CLIENTES}/${cliente.nodo}/${cliente.id_cliente}`,
        `al cliente ${cliente.nombre} ${cliente.apellido} de ${cliente.sucursal}`,
        cargarClientes
      );
    });

    document.querySelector(".total-registros").textContent =
      `Mostrando ${clientesFiltrados.length} registros`;
  }

  // Buscador y filtro de sucursales

  if (buscarCliente && tablaClientes && filtroSucursal) {
    buscarCliente.addEventListener("input", mostrarClientes);

    filtroSucursal.addEventListener("change", mostrarClientes);

    cargarClientes();
  }

  // Formulario de registro de clientes

  const modalCliente = document.getElementById("modalCliente");
  const cerrarModal = document.getElementById("cerrarModal");
  const cancelarModal = document.getElementById("cancelarModal");
  const formCliente = document.getElementById("formCliente");
  let clienteEnEdicion = null;

  // Cargar datos del cliente para editar

  if (tablaClientes && formCliente && modalCliente) {
    tablaClientes.addEventListener("click", function (evento) {
      const boton = evento.target.closest(".btn-editar");

      if (!boton) return;

      const id = Number(boton.dataset.id);
      const nodo = Number(boton.dataset.nodo);

      const cliente = clientes.find(
        (c) => c.id_cliente === id && c.nodo === nodo,
      );

      if (!cliente) return;

      clienteEnEdicion = cliente;

      document.getElementById("nombreCliente").value = cliente.nombre;

      document.getElementById("apellidoCliente").value = cliente.apellido;

      document.getElementById("correoCliente").value = cliente.correo || "";

      document.getElementById("telefonoCliente").value = cliente.telefono || "";

      document.getElementById("sucursalCliente").value = cliente.sucursal;

      document.getElementById("sucursalCliente").disabled = true;

      modalCliente.querySelector("h2").textContent = "Editar cliente";

      modalCliente.querySelector(".subtitulo").textContent =
        "Modifica los datos del cliente seleccionado.";

      formCliente.querySelector('button[type="submit"]').textContent =
        "Guardar cambios";

      modalCliente.style.display = "flex";
    });
  }

  if (btnNuevoCliente && modalCliente && formCliente) {
    // Abrir formulario
    btnNuevoCliente.addEventListener("click", function () {
      clienteEnEdicion = null;

      formCliente.reset();

      document.getElementById("sucursalCliente").disabled = false;

      modalCliente.querySelector("h2").textContent = "Nuevo cliente";

      modalCliente.querySelector(".subtitulo").textContent =
        "Completa los datos para registrar un cliente.";

      formCliente.querySelector('button[type="submit"]').textContent =
        "Guardar cliente";

      modalCliente.style.display = "flex";
    });

    // Cerrar formulario
    cerrarModal.addEventListener("click", function () {
      modalCliente.style.display = "none";
    });

    // Cancelar registro
    cancelarModal.addEventListener("click", function () {
      modalCliente.style.display = "none";
    });

    // Registrar cliente en PostgreSQL
    formCliente.addEventListener("submit", async function (evento) {
      evento.preventDefault();

      const nombre = document.getElementById("nombreCliente").value.trim();
      const apellido = document.getElementById("apellidoCliente").value.trim();
      const correo = document.getElementById("correoCliente").value.trim();
      const telefono = document.getElementById("telefonoCliente").value.trim();
      const sucursal = document.getElementById("sucursalCliente").value;

      const nodos = {
        Villahermosa: 1,
        Teapa: 2,
        Tacotalpa: 3,
      };

      const nodo = clienteEnEdicion ? clienteEnEdicion.nodo : nodos[sucursal];

      if (!nombre || !apellido || !nodo) {
        alert("Completa los campos obligatorios.");
        return;
      }

      // Determinar si se registra o se actualiza un cliente
      const metodo = clienteEnEdicion ? "PUT" : "POST";

      const url = clienteEnEdicion
        ? `${API_CLIENTES}/${nodo}/${clienteEnEdicion.id_cliente}`
        : `${API_CLIENTES}/${nodo}`;

      const botonGuardar = formCliente.querySelector('button[type="submit"]');

      botonGuardar.disabled = true;

      try {
        const respuesta = await fetch(url, {
          method: metodo,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nombre,
            apellido,
            correo,
            telefono,
          }),
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.mensaje);
        }

        alert(datos.mensaje);

        clienteEnEdicion = null;

        formCliente.reset();

        document.getElementById("sucursalCliente").disabled = false;

        modalCliente.style.display = "none";

        buscarCliente.value = "";

        filtroSucursal.value = String(nodo);

        await cargarClientes();
      } catch (error) {
        alert(error.message);
      } finally {
        botonGuardar.disabled = false;
      }
    });
  }

  // Módulo de vehículos

  const buscarVehiculo = document.getElementById("buscarVehiculo");
  const tablaVehiculos = document.getElementById("tablaVehiculos");
  const filtroSucursalVehiculo = document.getElementById(
    "filtroSucursalVehiculo",
  );
  const btnNuevoVehiculo = document.getElementById("btnNuevoVehiculo");

  const API_VEHICULOS = "/api/vehiculos";

  const sucursalesVehiculos = {
    1: "Villahermosa",
    2: "Teapa",
    3: "Tacotalpa",
  };

  let vehiculos = [];
  let vehiculoEnEdicion = null;

  // Consultar vehículos de los tres nodos

  async function cargarVehiculos() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_VEHICULOS}/${id}`)),
      );

      const datos = await Promise.all(
        respuestas.map((respuesta) => {
          if (!respuesta.ok) {
            throw new Error("Error al consultar vehículos");
          }

          return respuesta.json();
        }),
      );

      vehiculos = datos.flatMap((registros, indice) =>
        registros.map((vehiculo) => ({
          ...vehiculo,
          sucursal: sucursalesVehiculos[nodosPermitidos[indice]],
          nodo: nodosPermitidos[indice],
        })),
      );

      mostrarVehiculos();
    } catch (error) {
      console.error(error);

      document.querySelector(".total-registros").textContent =
        "Error al cargar los vehículos";
    }
  }

  // Mostrar vehículos en la tabla

  function mostrarVehiculos() {
    const texto = buscarVehiculo.value.trim().toLowerCase();
    const sucursal = filtroSucursalVehiculo.value;

    const vehiculosFiltrados = vehiculos.filter((vehiculo) => {
      const contenido = `
      ${vehiculo.id_vehiculo}
      ${vehiculo.marca}
      ${vehiculo.modelo}
      ${vehiculo.anio ?? ""}
      ${vehiculo.placa ?? ""}
      ${vehiculo.nombre}
      ${vehiculo.apellido}
      ${vehiculo.sucursal}
    `.toLowerCase();

      const coincideTexto = contenido.includes(texto);

      const coincideSucursal =
        sucursal === "todas" || vehiculo.nodo === Number(sucursal);

      return coincideTexto && coincideSucursal;
    });

    tablaVehiculos.innerHTML = "";

    vehiculosFiltrados.forEach((vehiculo) => {
      const fila = tablaVehiculos.insertRow();

      fila.insertCell().textContent = vehiculo.id_vehiculo;

      fila.insertCell().textContent = vehiculo.marca;

      fila.insertCell().textContent = vehiculo.modelo;

      fila.insertCell().textContent = vehiculo.anio ?? "Sin registrar";

      fila.insertCell().textContent = vehiculo.placa || "Sin registrar";

      fila.insertCell().textContent = `${vehiculo.nombre} ${vehiculo.apellido}`;

      fila.insertCell().textContent = vehiculo.sucursal;

      const celdaAcciones = fila.insertCell();

      const botonEditar = document.createElement("button");

      botonEditar.className = "btn-editar";
      botonEditar.type = "button";
      botonEditar.disabled = false;
      botonEditar.setAttribute("aria-label", "Editar vehículo");

      botonEditar.innerHTML = `
  <i class="bi bi-pencil-square"></i>
`;

      botonEditar.addEventListener("click", function () {
        editarVehiculo(vehiculo);
      });

      celdaAcciones.appendChild(botonEditar);

      agregarBotonEliminar(
        celdaAcciones,
        `${API_VEHICULOS}/${vehiculo.nodo}/${vehiculo.id_vehiculo}`,
        `el vehiculo ${vehiculo.marca} ${vehiculo.modelo} de ${vehiculo.sucursal}`,
        cargarVehiculos
      );
    });

    document.querySelector(".total-registros").textContent =
      `Mostrando ${vehiculosFiltrados.length} registros`;
  }

  // Buscador y filtro de sucursales

  if (buscarVehiculo && tablaVehiculos && filtroSucursalVehiculo) {
    buscarVehiculo.addEventListener("input", mostrarVehiculos);

    filtroSucursalVehiculo.addEventListener("change", mostrarVehiculos);

    cargarVehiculos();
  }

  // Formulario de registro de vehículos

  const modalVehiculo = document.getElementById("modalVehiculo");
  const cerrarModalVehiculo = document.getElementById("cerrarModalVehiculo");
  const cancelarModalVehiculo = document.getElementById(
    "cancelarModalVehiculo",
  );
  const formVehiculo = document.getElementById("formVehiculo");
  const sucursalVehiculo = document.getElementById("sucursalVehiculo");
  const clienteVehiculo = document.getElementById("clienteVehiculo");

  if (btnNuevoVehiculo && modalVehiculo && formVehiculo) {
    // Abrir formulario

    btnNuevoVehiculo.addEventListener("click", function () {
      vehiculoEnEdicion = null;

      sucursalVehiculo.disabled = false;

      modalVehiculo.querySelector("h2").textContent = "Registrar vehículo";

      modalVehiculo.querySelector(".subtitulo").textContent =
        "Ingresa los datos del nuevo vehículo.";

      formVehiculo.querySelector('button[type="submit"]').textContent =
        "Guardar vehículo";
      formVehiculo.reset();

      clienteVehiculo.innerHTML =
        '<option value="">Seleccionar cliente</option>';

      clienteVehiculo.disabled = true;

      modalVehiculo.style.display = "flex";
      if (!esAdministrador) sucursalVehiculo.dispatchEvent(new Event("change"));
    });

    // Cerrar formulario

    cerrarModalVehiculo.addEventListener("click", function () {
      modalVehiculo.style.display = "none";
    });

    // Cancelar registro

    cancelarModalVehiculo.addEventListener("click", function () {
      modalVehiculo.style.display = "none";
    });

    // Evitar el envío hasta conectar la API POST

    // Registrar vehículo en la base de datos

    formVehiculo.addEventListener("submit", async function (evento) {
      evento.preventDefault();

      const nodo = sucursalVehiculo.value;

      const vehiculo = {
        marca: document.getElementById("marcaVehiculo").value.trim(),
        modelo: document.getElementById("modeloVehiculo").value.trim(),
        anio: document.getElementById("anioVehiculo").value || null,
        placa: document.getElementById("placaVehiculo").value.trim() || null,
        id_cliente: Number(clienteVehiculo.value),
      };

      if (
        !nodo ||
        !vehiculo.marca ||
        !vehiculo.modelo ||
        clienteVehiculo.disabled ||
        !vehiculo.id_cliente
      ) {
        alert("Completa los campos obligatorios.");
        return;
      }

      const botonGuardar = formVehiculo.querySelector('button[type="submit"]');

      botonGuardar.disabled = true;
      botonGuardar.textContent = "Guardando...";

      try {
        const url = vehiculoEnEdicion
          ? `${API_VEHICULOS}/${nodo}/${vehiculoEnEdicion.id_vehiculo}`
          : `${API_VEHICULOS}/${nodo}`;

        const metodo = vehiculoEnEdicion ? "PUT" : "POST";

        const respuesta = await fetch(url, {
          method: metodo,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(vehiculo),
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.mensaje || "Error al registrar vehículo");
        }

        alert(datos.mensaje);

        vehiculoEnEdicion = null;

        sucursalVehiculo.disabled = false;

        formVehiculo.reset();

        clienteVehiculo.innerHTML =
          '<option value="">Seleccionar cliente</option>';

        clienteVehiculo.disabled = true;

        modalVehiculo.style.display = "none";

        buscarVehiculo.value = "";
        filtroSucursalVehiculo.value = nodo;

        await cargarVehiculos();
      } catch (error) {
        console.error(error);
        alert(error.message);
      } finally {
        botonGuardar.disabled = false;

        botonGuardar.textContent = vehiculoEnEdicion
          ? "Guardar cambios"
          : "Guardar vehículo";
      }
    });
  }

  // Cargar clientes de la sucursal seleccionada

  if (sucursalVehiculo && clienteVehiculo) {
    sucursalVehiculo.addEventListener("change", async function () {
      const nodo = sucursalVehiculo.value;

      clienteVehiculo.innerHTML =
        '<option value="">Seleccionar cliente</option>';

      clienteVehiculo.disabled = true;

      if (!nodo) return;

      try {
        const respuesta = await fetch(`${API_CLIENTES}/${nodo}`);

        if (!respuesta.ok) {
          throw new Error("Error al consultar clientes");
        }

        const datos = await respuesta.json();

        if (sucursalVehiculo.value !== nodo) return;

        datos.forEach((cliente) => {
          const opcion = document.createElement("option");

          opcion.value = cliente.id_cliente;

          opcion.textContent = `${cliente.nombre} ${cliente.apellido}`;

          clienteVehiculo.appendChild(opcion);
        });

        clienteVehiculo.disabled = datos.length === 0;
      } catch (error) {
        console.error(error);

        if (sucursalVehiculo.value === nodo) {
          alert("No se pudieron cargar los clientes.");
        }
      }
    });
  }
  // Abrir formulario para editar vehículo

  async function editarVehiculo(vehiculo) {
    vehiculoEnEdicion = vehiculo;

    formVehiculo.reset();

    modalVehiculo.querySelector("h2").textContent = "Editar vehículo";

    modalVehiculo.querySelector(".subtitulo").textContent =
      "Modifica los datos del vehículo seleccionado.";

    document.getElementById("marcaVehiculo").value = vehiculo.marca;

    document.getElementById("modeloVehiculo").value = vehiculo.modelo;

    document.getElementById("anioVehiculo").value = vehiculo.anio ?? "";

    document.getElementById("placaVehiculo").value = vehiculo.placa ?? "";

    sucursalVehiculo.value = vehiculo.nodo;

    sucursalVehiculo.disabled = true;

    clienteVehiculo.innerHTML = '<option value="">Seleccionar cliente</option>';

    clienteVehiculo.disabled = true;

    formVehiculo.querySelector('button[type="submit"]').textContent =
      "Guardar cambios";

    modalVehiculo.style.display = "flex";

    try {
      const respuesta = await fetch(`${API_CLIENTES}/${vehiculo.nodo}`);

      if (!respuesta.ok) {
        throw new Error("Error al consultar clientes");
      }

      const datos = await respuesta.json();

      if (vehiculoEnEdicion !== vehiculo) return;

      datos.forEach((cliente) => {
        const opcion = document.createElement("option");

        opcion.value = cliente.id_cliente;

        opcion.textContent = `${cliente.nombre} ${cliente.apellido}`;

        clienteVehiculo.appendChild(opcion);
      });

      clienteVehiculo.value = vehiculo.id_cliente;

      clienteVehiculo.disabled = datos.length === 0;
    } catch (error) {
      console.error(error);
      alert("No se pudieron cargar los clientes.");
    }
  }

  // ========================================
  // MÓDULO DE INVENTARIOS
  // ========================================

  const buscarInventario = document.getElementById("buscarInventario");
  const tablaInventarios = document.getElementById("tablaInventarios");

  const filtroSucursalInventario = document.getElementById(
    "filtroSucursalInventario",
  );

  const filtroEstadoInventario = document.getElementById(
    "filtroEstadoInventario",
  );

  const API_INVENTARIOS = "/api/inventarios";

  let inventarios = [];

  // Cargar inventarios de las tres sucursales

  async function cargarInventarios() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_INVENTARIOS}/${id}`)),
      );

      if (respuestas.some((respuesta) => !respuesta.ok)) {
        throw new Error("Error al consultar inventarios");
      }

      const datos = await Promise.all(
        respuestas.map((respuesta) => respuesta.json()),
      );

      inventarios = datos.flat();

      actualizarResumenInventarios();
      mostrarInventarios();
    } catch (error) {
      console.error(error);

      document.querySelector(".total-registros").textContent =
        "Error al cargar los inventarios";
    }
  }

  // Determinar el estado de cada refacción

  function obtenerEstadoInventario(inventario) {
    if (inventario.existencia === 0) {
      return {
        texto: "Agotado",
        valor: "agotado",
      };
    }

    if (inventario.existencia < inventario.stock_minimo) {
      return {
        texto: "Stock bajo",
        valor: "bajo",
      };
    }

    if (inventario.existencia === inventario.stock_minimo) {
      return {
        texto: "Stock mínimo",
        valor: "minimo",
      };
    }

    return {
      texto: "Disponible",
      valor: "disponible",
    };
  }

  // Actualizar tarjetas de resumen

  function actualizarResumenInventarios() {
    const totalUnidades = inventarios.reduce(
      (total, inventario) => total + inventario.existencia,
      0,
    );

    const stockBajo = inventarios.filter(
      (inventario) =>
        inventario.existencia > 0 &&
        inventario.existencia < inventario.stock_minimo,
    ).length;

    const agotados = inventarios.filter(
      (inventario) => inventario.existencia === 0,
    ).length;

    document.getElementById("totalInventarios").textContent =
      inventarios.length;

    document.getElementById("totalExistencias").textContent = totalUnidades;

    document.getElementById("totalStockBajo").textContent = stockBajo;

    document.getElementById("totalAgotados").textContent = agotados;
  }

  // Mostrar inventarios en la tabla

  function mostrarInventarios() {
    const busqueda = buscarInventario.value.toLowerCase().trim();
    const sucursal = filtroSucursalInventario.value;
    const estadoSeleccionado = filtroEstadoInventario.value;

    const inventariosFiltrados = inventarios.filter((inventario) => {
      const estado = obtenerEstadoInventario(inventario);

      const coincideBusqueda = inventario.refaccion
        .toLowerCase()
        .includes(busqueda);

      const coincideSucursal =
        sucursal === "todas" || String(inventario.id_sucursal) === sucursal;

      const coincideEstado =
        estadoSeleccionado === "todos" || estado.valor === estadoSeleccionado;

      return coincideBusqueda && coincideSucursal && coincideEstado;
    });

    tablaInventarios.innerHTML = "";

    inventariosFiltrados.forEach((inventario) => {
      const fila = document.createElement("tr");

      const valores = [
        inventario.id_inventario,
        inventario.refaccion,
        inventario.sucursal,
        inventario.existencia,
        inventario.stock_minimo,
      ];

      valores.forEach((valor, indice) => {
        const celda = document.createElement("td");

        if (indice === 6) {
          const estado = document.createElement("span");

          estado.textContent = valor;

          if (valor === "PENDIENTE") {
            estado.classList.add("estado-pendiente");
          } else if (valor === "RECIBIDO") {
            estado.classList.add("estado-recibido");
          }

          celda.appendChild(estado);
        } else {
          celda.textContent = valor;
        }

        fila.appendChild(celda);
      });

      // Estado del inventario

      const estado = obtenerEstadoInventario(inventario);
      const celdaEstado = document.createElement("td");
      const etiquetaEstado = document.createElement("span");

      etiquetaEstado.className = `estado-inventario estado-${estado.valor}`;

      etiquetaEstado.textContent = estado.texto;

      celdaEstado.appendChild(etiquetaEstado);
      fila.appendChild(celdaEstado);

      // Botón de edición

      const celdaAcciones = document.createElement("td");
      const botonEditar = document.createElement("button");

      botonEditar.type = "button";
      botonEditar.className = "btn-editar";
      botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i>';
      botonEditar.title = "Actualizar existencia";
      botonEditar.disabled = !(esAdministrador || usuarioActual.rol === "GERENTE");

      botonEditar.addEventListener("click", () => {
        editarInventario(inventario);
      });

      celdaAcciones.appendChild(botonEditar);
      fila.appendChild(celdaAcciones);

      tablaInventarios.appendChild(fila);
    });

    document.querySelector(".total-registros").textContent =
      `Mostrando ${inventariosFiltrados.length} de ${inventarios.length} registros`;
  }

  // Eventos de búsqueda y filtros

  if (tablaInventarios) {
    cargarInventarios();

    buscarInventario.addEventListener("input", mostrarInventarios);

    filtroSucursalInventario.addEventListener("change", mostrarInventarios);

    filtroEstadoInventario.addEventListener("change", mostrarInventarios);
  }

  // ========================================
  // ACTUALIZAR EXISTENCIA DE INVENTARIO
  // ========================================

  const modalInventario = document.getElementById("modalInventario");
  const formInventario = document.getElementById("formInventario");
  const cerrarModalInventario = document.getElementById(
    "cerrarModalInventario",
  );
  const cancelarModalInventario = document.getElementById(
    "cancelarModalInventario",
  );

  let inventarioSeleccionado = null;

  // Abrir formulario para modificar existencia

  function editarInventario(inventario) {
    inventarioSeleccionado = inventario;

    document.getElementById("refaccionInventario").value = inventario.refaccion;

    document.getElementById("sucursalInventario").value = inventario.sucursal;

    document.getElementById("stockMinimoInventario").value =
      inventario.stock_minimo;

    document.getElementById("existenciaInventario").value =
      inventario.existencia;

    modalInventario.style.display = "flex";
  }

  // Cerrar formulario

  function ocultarModalInventario() {
    modalInventario.style.display = "none";

    formInventario.reset();

    inventarioSeleccionado = null;
  }

  // Eventos del formulario

  if (formInventario && modalInventario) {
    cerrarModalInventario.addEventListener("click", ocultarModalInventario);

    cancelarModalInventario.addEventListener("click", ocultarModalInventario);

    // Guardar cambios en PostgreSQL

    formInventario.addEventListener("submit", async function (evento) {
      evento.preventDefault();

      if (!inventarioSeleccionado) return;

      const existencia = document.getElementById(
        "existenciaInventario",
      ).valueAsNumber;

      if (
        !Number.isInteger(existencia) ||
        existencia < 0 ||
        existencia > 2147483647
      ) {
        alert("Ingresa una cantidad válida.");
        return;
      }

      const sucursal = inventarioSeleccionado.id_sucursal;
      const id = inventarioSeleccionado.id_inventario;

      const botonGuardar = formInventario.querySelector(
        'button[type="submit"]',
      );

      botonGuardar.disabled = true;
      botonGuardar.textContent = "Guardando...";

      try {
        const respuesta = await fetch(`${API_INVENTARIOS}/${sucursal}/${id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            existencia,
          }),
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.mensaje || "Error al actualizar existencia");
        }

        alert(datos.mensaje);

        ocultarModalInventario();

        await cargarInventarios();
      } catch (error) {
        console.error(error);
        alert(error.message);
      } finally {
        botonGuardar.disabled = false;
        botonGuardar.textContent = "Guardar cambios";
      }
    });
  }

  // ========================================
  // MÓDULO DE VENTAS
  // ========================================

  const buscarVenta = document.getElementById("buscarVenta");
  const tablaVentas = document.getElementById("tablaVentas");
  const filtroSucursalVenta = document.getElementById("filtroSucursalVenta");
  const btnNuevaVenta = document.getElementById("btnNuevaVenta");

  const API_VENTAS = "/api/ventas";

  let ventas = [];

  // Formato de moneda

  function formatoMonedaVenta(cantidad) {
    return Number(cantidad).toLocaleString("es-MX", {
      style: "currency",
      currency: "MXN",
    });
  }

  // Consultar ventas de las tres sucursales

  async function cargarVentas() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_VENTAS}/${id}`)),
      );

      if (respuestas.some((respuesta) => !respuesta.ok)) {
        throw new Error("Error al consultar ventas");
      }

      const datos = await Promise.all(
        respuestas.map((respuesta) => respuesta.json()),
      );

      ventas = datos.flat();

      actualizarResumenVentas();
      mostrarVentas();
    } catch (error) {
      console.error(error);

      document.querySelector(".total-registros").textContent =
        "Error al cargar las ventas";
    }
  }

  // Actualizar tarjetas de resumen

  function actualizarResumenVentas() {
    const ingresos = ventas.reduce(
      (total, venta) => total + Number(venta.total),
      0,
    );

    const promedio = ventas.length > 0 ? ingresos / ventas.length : 0;

    const sucursalesConVentas = new Set(
      ventas.map((venta) => venta.id_sucursal),
    ).size;

    document.getElementById("totalVentas").textContent = ventas.length;

    document.getElementById("totalIngresos").textContent =
      formatoMonedaVenta(ingresos);

    document.getElementById("promedioVentas").textContent =
      formatoMonedaVenta(promedio);

    document.getElementById("sucursalesVentas").textContent =
      sucursalesConVentas;
  }

  // Mostrar ventas en la tabla

  function mostrarVentas() {
    const busqueda = buscarVenta.value.trim().toLowerCase();
    const sucursal = filtroSucursalVenta.value;

    const ventasFiltradas = ventas.filter((venta) => {
      const contenido = `
      ${venta.id_venta}
      ${venta.nombre}
      ${venta.apellido}
      ${venta.marca}
      ${venta.modelo}
      ${venta.placa || ""}
      ${venta.sucursal}
    `.toLowerCase();

      const coincideBusqueda = contenido.includes(busqueda);

      const coincideSucursal =
        sucursal === "todas" || String(venta.id_sucursal) === sucursal;

      return coincideBusqueda && coincideSucursal;
    });

    tablaVentas.innerHTML = "";

    ventasFiltradas.forEach((venta) => {
      const fila = tablaVentas.insertRow();

      fila.insertCell().textContent = venta.id_venta;

      fila.insertCell().textContent = `${venta.nombre} ${venta.apellido}`;

      fila.insertCell().textContent = `${venta.marca} ${venta.modelo}`;

      fila.insertCell().textContent = venta.placa || "Sin registrar";

      fila.insertCell().textContent = venta.sucursal;

      fila.insertCell().textContent = new Date(venta.fecha).toLocaleDateString(
        "es-MX",
      );

      fila.insertCell().textContent = formatoMonedaVenta(venta.total);

      // Botón para consultar detalles

      const celdaAcciones = fila.insertCell();

      const botonDetalles = document.createElement("button");

      botonDetalles.type = "button";
      botonDetalles.className = "btn-editar";
      botonDetalles.innerHTML = '<i class="bi bi-eye"></i>';
      botonDetalles.title = "Ver detalles de venta";
      botonDetalles.disabled = false;

      botonDetalles.addEventListener("click", () => {
        mostrarDetallesVenta(venta);
      });

      celdaAcciones.appendChild(botonDetalles);
    });

    document.querySelector(".total-registros").textContent =
      `Mostrando ${ventasFiltradas.length} de ${ventas.length} registros`;
  }

  // Eventos de búsqueda y filtro

  if (tablaVentas && buscarVenta && filtroSucursalVenta) {
    cargarVentas();

    buscarVenta.addEventListener("input", mostrarVentas);

    filtroSucursalVenta.addEventListener("change", mostrarVentas);
  }

  // ========================================
  // CONSULTAR DETALLES DE VENTA
  // ========================================

  const modalDetallesVenta = document.getElementById("modalDetallesVenta");
  const tablaDetallesVenta = document.getElementById("tablaDetallesVenta");
  const cerrarDetallesVenta = document.getElementById("cerrarDetallesVenta");
  const btnCerrarDetalles = document.getElementById("btnCerrarDetalles");

  // Consultar detalles desde PostgreSQL

  async function mostrarDetallesVenta(venta) {
    try {
      const respuesta = await fetch(
        `${API_VENTAS}/${venta.id_sucursal}/${venta.id_venta}/detalles`,
      );

      if (!respuesta.ok) {
        throw new Error("Error al consultar los detalles de la venta");
      }

      const detalles = await respuesta.json();

      // Mostrar información general de la venta

      document.getElementById("detalleIdVenta").textContent = venta.id_venta;

      document.getElementById("detalleClienteVenta").textContent =
        `${venta.nombre} ${venta.apellido}`;

      document.getElementById("detalleVehiculoVenta").textContent =
        `${venta.marca} ${venta.modelo}`;

      document.getElementById("detalleSucursalVenta").textContent =
        venta.sucursal;

      document.getElementById("detalleFechaVenta").textContent = new Date(
        venta.fecha,
      ).toLocaleDateString("es-MX");

      document.getElementById("detalleTotalVenta").textContent =
        formatoMonedaVenta(venta.total);

      // Limpiar tabla de detalles

      tablaDetallesVenta.innerHTML = "";

      // Mostrar refacciones vendidas

      detalles.forEach((detalle) => {
        const fila = tablaDetallesVenta.insertRow();

        fila.insertCell().textContent = detalle.refaccion;

        fila.insertCell().textContent = detalle.cantidad;

        fila.insertCell().textContent = formatoMonedaVenta(
          detalle.precio_unitario,
        );

        fila.insertCell().textContent = formatoMonedaVenta(detalle.subtotal);
      });

      // Abrir ventana

      modalDetallesVenta.style.display = "flex";
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  }

  // Cerrar ventana de detalles

  function ocultarDetallesVenta() {
    modalDetallesVenta.style.display = "none";
  }

  // Eventos de los botones

  if (modalDetallesVenta && cerrarDetallesVenta && btnCerrarDetalles) {
    cerrarDetallesVenta.addEventListener("click", ocultarDetallesVenta);

    btnCerrarDetalles.addEventListener("click", ocultarDetallesVenta);
  }

  // ========================================
  // FORMULARIO DE NUEVA VENTA
  // ========================================

  const modalNuevaVenta = document.getElementById("modalNuevaVenta");
  const formNuevaVenta = document.getElementById("formNuevaVenta");
  const cerrarNuevaVenta = document.getElementById("cerrarNuevaVenta");
  const cancelarNuevaVenta = document.getElementById("cancelarNuevaVenta");

  // Abrir formulario
  function abrirNuevaVenta() {
    formNuevaVenta.reset();
    cargarDatosNuevaVenta();
    cargarRefaccionesNuevaVenta();
    modalNuevaVenta.style.display = "flex";
  }

  // Cerrar formulario
  function ocultarNuevaVenta() {
    modalNuevaVenta.style.display = "none";
    formNuevaVenta.reset();
  }

  // Eventos del formulario
  if (btnNuevaVenta && modalNuevaVenta && formNuevaVenta) {
    btnNuevaVenta.disabled = false;

    btnNuevaVenta.addEventListener("click", abrirNuevaVenta);

    cerrarNuevaVenta.addEventListener("click", ocultarNuevaVenta);

    cancelarNuevaVenta.addEventListener("click", ocultarNuevaVenta);
  }

  // ========================================
  // CARGAR DATOS PARA NUEVA VENTA
  // ========================================

  const sucursalNuevaVenta = document.getElementById("sucursalNuevaVenta");
  const clienteNuevaVenta = document.getElementById("clienteNuevaVenta");
  const vehiculoNuevaVenta = document.getElementById("vehiculoNuevaVenta");

  let vehiculosNuevaVenta = [];
  let solicitudNuevaVenta = 0;

  // Cargar clientes y vehículos de la sucursal
  async function cargarDatosNuevaVenta() {
    const sucursal = sucursalNuevaVenta.value;
    const solicitud = ++solicitudNuevaVenta;

    clienteNuevaVenta.innerHTML =
      '<option value="">Seleccionar cliente</option>';

    vehiculoNuevaVenta.innerHTML =
      '<option value="">Seleccionar vehículo</option>';

    clienteNuevaVenta.disabled = true;
    vehiculoNuevaVenta.disabled = true;

    vehiculosNuevaVenta = [];

    if (!sucursal) {
      return;
    }

    try {
      const [respuestaClientes, respuestaVehiculos] = await Promise.all([
        fetch(`/api/clientes/${sucursal}`),
        fetch(`/api/vehiculos/${sucursal}`),
      ]);

      if (!respuestaClientes.ok || !respuestaVehiculos.ok) {
        throw new Error("Error al consultar los datos");
      }

      const clientesSucursal = await respuestaClientes.json();
      const vehiculosSucursal = await respuestaVehiculos.json();

      if (
        solicitud !== solicitudNuevaVenta ||
        sucursalNuevaVenta.value !== sucursal
      ) {
        return;
      }

      vehiculosNuevaVenta = vehiculosSucursal;

      clientesSucursal.forEach((cliente) => {
        const opcion = document.createElement("option");

        opcion.value = cliente.id_cliente;
        opcion.textContent = `${cliente.nombre} ${cliente.apellido}`;

        clienteNuevaVenta.appendChild(opcion);
      });

      clienteNuevaVenta.disabled = false;
    } catch (error) {
      if (solicitud === solicitudNuevaVenta) {
        console.error(error);
        alert("No se pudieron cargar los clientes y vehículos");
      }
    }
  }

  // Mostrar vehículos del cliente seleccionado
  function cargarVehiculosNuevaVenta() {
    const idCliente = Number(clienteNuevaVenta.value);

    vehiculoNuevaVenta.innerHTML =
      '<option value="">Seleccionar vehículo</option>';

    vehiculoNuevaVenta.disabled = true;

    if (!idCliente) {
      return;
    }

    const vehiculosCliente = vehiculosNuevaVenta.filter(
      (vehiculo) => Number(vehiculo.id_cliente) === idCliente,
    );

    vehiculosCliente.forEach((vehiculo) => {
      const opcion = document.createElement("option");

      opcion.value = vehiculo.id_vehiculo;
      opcion.textContent = `${vehiculo.marca} ${vehiculo.modelo} - ${vehiculo.placa || "Sin placa"}`;

      vehiculoNuevaVenta.appendChild(opcion);
    });

    vehiculoNuevaVenta.disabled = vehiculosCliente.length === 0;
  }

  // Eventos de los selectores
  if (sucursalNuevaVenta && clienteNuevaVenta && vehiculoNuevaVenta) {
    sucursalNuevaVenta.addEventListener("change", cargarDatosNuevaVenta);

    clienteNuevaVenta.addEventListener("change", cargarVehiculosNuevaVenta);
  }

  // ========================================
  // REFACCIONES PARA NUEVA VENTA
  // ========================================

  const refaccionNuevaVenta = document.getElementById("refaccionNuevaVenta");
  const precioNuevaVenta = document.getElementById("precioNuevaVenta");
  const existenciaNuevaVenta = document.getElementById("existenciaNuevaVenta");
  const cantidadNuevaVenta = document.getElementById("cantidadNuevaVenta");
  const btnAgregarRefaccionVenta = document.getElementById(
    "btnAgregarRefaccionVenta",
  );

  let refaccionesNuevaVenta = [];
  let solicitudRefaccionesVenta = 0;

  // Cargar refacciones e inventario de la sucursal
  async function cargarRefaccionesNuevaVenta() {
    const sucursal = sucursalNuevaVenta.value;
    const solicitud = ++solicitudRefaccionesVenta;

    refaccionesNuevaVenta = [];

    refaccionNuevaVenta.innerHTML =
      '<option value="">Seleccionar refacción</option>';

    refaccionNuevaVenta.disabled = true;

    mostrarDatosRefaccionVenta();

    if (!sucursal) {
      return;
    }

    try {
      const [respuestaRefacciones, respuestaInventarios] = await Promise.all([
        fetch(`/api/refacciones/${sucursal}`),
        fetch(`/api/inventarios/${sucursal}`),
      ]);

      if (!respuestaRefacciones.ok || !respuestaInventarios.ok) {
        throw new Error("Error al consultar las refacciones");
      }

      const refaccionesSucursal = await respuestaRefacciones.json();
      const inventariosSucursal = await respuestaInventarios.json();

      if (
        solicitud !== solicitudRefaccionesVenta ||
        sucursalNuevaVenta.value !== sucursal
      ) {
        return;
      }

      // Relacionar refacciones con sus existencias
      refaccionesNuevaVenta = refaccionesSucursal.map((refaccion) => {
        const inventario = inventariosSucursal.find(
          (registro) =>
            Number(registro.id_refaccion) === Number(refaccion.id_refaccion) &&
            Number(registro.id_sucursal) === Number(sucursal),
        );

        return {
          ...refaccion,
          existencia: inventario ? Number(inventario.existencia) : 0,
        };
      });

      // Agregar opciones al selector
      refaccionesNuevaVenta.forEach((refaccion) => {
        const opcion = document.createElement("option");

        opcion.value = refaccion.id_refaccion;
        opcion.textContent = refaccion.nombre;

        if (refaccion.existencia === 0) {
          opcion.textContent += " (Agotado)";
        }

        refaccionNuevaVenta.appendChild(opcion);
      });

      refaccionNuevaVenta.disabled = false;
    } catch (error) {
      if (solicitud === solicitudRefaccionesVenta) {
        console.error(error);
        alert("No se pudieron cargar las refacciones");
      }
    }
  }

  // Mostrar precio y existencia de la refacción
  function mostrarDatosRefaccionVenta() {
    const idRefaccion = Number(refaccionNuevaVenta.value);

    const refaccion = refaccionesNuevaVenta.find(
      (registro) => Number(registro.id_refaccion) === idRefaccion,
    );

    precioNuevaVenta.value = "$0.00";
    existenciaNuevaVenta.value = 0;
    cantidadNuevaVenta.value = 1;
    cantidadNuevaVenta.disabled = true;
    cantidadNuevaVenta.removeAttribute("max");
    btnAgregarRefaccionVenta.disabled = true;

    if (!refaccion) {
      return;
    }

    const detalleExistente = detallesNuevaVenta.find(
      (detalle) => detalle.id_refaccion === idRefaccion,
    );

    const cantidadAgregada = detalleExistente ? detalleExistente.cantidad : 0;

    const existenciaDisponible = refaccion.existencia - cantidadAgregada;

    precioNuevaVenta.value = formatoMonedaVenta(refaccion.precio);
    existenciaNuevaVenta.value = existenciaDisponible;

    if (existenciaDisponible > 0) {
      cantidadNuevaVenta.disabled = false;
      cantidadNuevaVenta.max = existenciaDisponible;
      btnAgregarRefaccionVenta.disabled = false;
    }
  }

  // Eventos
  if (sucursalNuevaVenta && refaccionNuevaVenta) {
    sucursalNuevaVenta.addEventListener("change", cargarRefaccionesNuevaVenta);

    refaccionNuevaVenta.addEventListener("change", mostrarDatosRefaccionVenta);
  }

  // ========================================
  // DETALLES DE NUEVA VENTA
  // ========================================

  const tablaNuevaVenta = document.getElementById("tablaNuevaVenta");
  const importeNuevaVenta = document.getElementById("importeNuevaVenta");
  const btnRegistrarVenta = document.getElementById("btnRegistrarVenta");

  let detallesNuevaVenta = [];

  // Agregar una refacción a la venta
  function agregarRefaccionNuevaVenta() {
    const idRefaccion = Number(refaccionNuevaVenta.value);
    const cantidad = Number(cantidadNuevaVenta.value);

    const refaccion = refaccionesNuevaVenta.find(
      (registro) => Number(registro.id_refaccion) === idRefaccion,
    );

    if (!refaccion) {
      alert("Selecciona una refacción");
      return;
    }

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      alert("Ingresa una cantidad válida");
      return;
    }

    // Buscar si la refacción ya fue agregada
    const detalleExistente = detallesNuevaVenta.find(
      (detalle) => detalle.id_refaccion === idRefaccion,
    );

    const cantidadAnterior = detalleExistente ? detalleExistente.cantidad : 0;

    const cantidadTotal = cantidadAnterior + cantidad;

    // Validar existencias disponibles
    if (cantidadTotal > refaccion.existencia) {
      alert("No hay suficientes existencias disponibles");
      return;
    }

    if (detalleExistente) {
      detalleExistente.cantidad = cantidadTotal;
      detalleExistente.subtotal =
        cantidadTotal * detalleExistente.precio_unitario;
    } else {
      detallesNuevaVenta.push({
        id_refaccion: idRefaccion,
        nombre: refaccion.nombre,
        cantidad: cantidad,
        precio_unitario: Number(refaccion.precio),
        subtotal: cantidad * Number(refaccion.precio),
      });
    }

    mostrarDetallesNuevaVenta();

    refaccionNuevaVenta.value = "";
    mostrarDatosRefaccionVenta();
  }

  // Mostrar las refacciones agregadas
  function mostrarDetallesNuevaVenta() {
    tablaNuevaVenta.innerHTML = "";

    if (detallesNuevaVenta.length === 0) {
      tablaNuevaVenta.innerHTML = `
      <tr>
        <td colspan="5">
          No se han agregado refacciones.
        </td>
      </tr>
    `;
    }

    detallesNuevaVenta.forEach((detalle) => {
      const fila = tablaNuevaVenta.insertRow();

      fila.insertCell().textContent = detalle.nombre;
      fila.insertCell().textContent = detalle.cantidad;

      fila.insertCell().textContent = formatoMonedaVenta(
        detalle.precio_unitario,
      );

      fila.insertCell().textContent = formatoMonedaVenta(detalle.subtotal);

      const celdaAcciones = fila.insertCell();

      const botonQuitar = document.createElement("button");

      botonQuitar.type = "button";
      botonQuitar.className = "btn-quitar-refaccion";
      botonQuitar.innerHTML = '<i class="bi bi-trash"></i>';
      botonQuitar.title = "Quitar refacción";

      botonQuitar.addEventListener("click", () => {
        quitarRefaccionNuevaVenta(detalle.id_refaccion);
      });

      celdaAcciones.appendChild(botonQuitar);
    });

    calcularTotalNuevaVenta();
  }

  // Quitar una refacción
  function quitarRefaccionNuevaVenta(idRefaccion) {
    detallesNuevaVenta = detallesNuevaVenta.filter(
      (detalle) => detalle.id_refaccion !== idRefaccion,
    );

    mostrarDetallesNuevaVenta();
    mostrarDatosRefaccionVenta();
  }

  // Calcular el total de la venta
  function calcularTotalNuevaVenta() {
    const totalCentavos = detallesNuevaVenta.reduce(
      (acumulado, detalle) =>
        acumulado +
        Math.round(detalle.precio_unitario * 100) * detalle.cantidad,
      0,
    );

    importeNuevaVenta.textContent = formatoMonedaVenta(totalCentavos / 100);

    validarNuevaVenta();
  }

  // Limpiar las refacciones agregadas
  function limpiarDetallesNuevaVenta() {
    detallesNuevaVenta = [];
    mostrarDetallesNuevaVenta();
  }

  // Eventos
  if (tablaNuevaVenta && btnAgregarRefaccionVenta) {
    btnAgregarRefaccionVenta.addEventListener(
      "click",
      agregarRefaccionNuevaVenta,
    );

    sucursalNuevaVenta.addEventListener("change", limpiarDetallesNuevaVenta);
  }

  // Validar formulario de nueva venta
  let registrandoNuevaVenta = false;

  function validarNuevaVenta() {
    btnRegistrarVenta.disabled =
      registrandoNuevaVenta ||
      !sucursalNuevaVenta.value ||
      !clienteNuevaVenta.value ||
      !vehiculoNuevaVenta.value ||
      detallesNuevaVenta.length === 0;
  }

  // ========================================
  // REGISTRAR NUEVA VENTA
  // ========================================

  async function registrarNuevaVenta(evento) {
    evento.preventDefault();

    if (registrandoNuevaVenta) {
      return;
    }

    const sucursal = sucursalNuevaVenta.value;
    const idCliente = Number(clienteNuevaVenta.value);
    const idVehiculo = Number(vehiculoNuevaVenta.value);

    if (!sucursal || !idCliente || !idVehiculo) {
      alert("Completa los datos de la venta");
      return;
    }

    if (detallesNuevaVenta.length === 0) {
      alert("Agrega al menos una refacción");
      return;
    }

    const datosVenta = {
      id_cliente: idCliente,
      id_vehiculo: idVehiculo,
      detalles: detallesNuevaVenta.map((detalle) => ({
        id_refaccion: detalle.id_refaccion,
        cantidad: detalle.cantidad,
      })),
    };

    const confirmar = confirm(
      `¿Deseas registrar la venta por ${importeNuevaVenta.textContent}?`,
    );

    if (!confirmar) {
      return;
    }

    registrandoNuevaVenta = true;

    // Bloquear el formulario mientras se registra
    const controles = Array.from(
      modalNuevaVenta.querySelectorAll("input, select, button"),
    );

    const estadosAnteriores = controles.map((control) => control.disabled);

    controles.forEach((control) => {
      control.disabled = true;
    });

    btnRegistrarVenta.textContent = "Registrando...";

    let ventaRegistrada = false;

    try {
      const respuesta = await fetch(`${API_VENTAS}/${sucursal}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datosVenta),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        alert(resultado.mensaje || "Error al registrar la venta");
        return;
      }

      ventaRegistrada = true;

      alert(
        `Venta registrada correctamente.\nID de venta: ${resultado.venta.id_venta}`,
      );
    } catch (error) {
      console.error(error);

      alert(
        "No se pudo confirmar el registro. Consulta la tabla de ventas antes de volver a intentarlo.",
      );
    } finally {
      registrandoNuevaVenta = false;

      controles.forEach((control, indice) => {
        control.disabled = estadosAnteriores[indice];
      });

      btnRegistrarVenta.innerHTML =
        '<i class="bi bi-check-lg"></i> Registrar venta';

      if (ventaRegistrada) {
        ocultarNuevaVenta();
        limpiarDetallesNuevaVenta();
      }

      validarNuevaVenta();
      await cargarVentas();
    }
  }

  // ==========================================
  // MÓDULO DE PEDIDOS
  // ==========================================

  const tablaPedidos = document.getElementById("tablaPedidos");
  const buscarPedido = document.getElementById("buscarPedido");
  const filtroSucursalPedido = document.getElementById("filtroSucursalPedido");
  const filtroEstadoPedido = document.getElementById("filtroEstadoPedido");

  const API_PEDIDOS = "/api/pedidos";

  let pedidos = [];

  // Consultar pedidos de las tres sucursales

  async function cargarPedidos() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_PEDIDOS}/${id}`)),
      );

      const datos = await Promise.all(
        respuestas.map((respuesta) => {
          if (!respuesta.ok) {
            throw new Error("Error al consultar pedidos");
          }

          return respuesta.json();
        }),
      );

      pedidos = datos.flat();

      actualizarResumenPedidos();
      mostrarPedidos();
    } catch (error) {
      console.error(error);

      tablaPedidos.innerHTML = `
      <tr>
        <td colspan="8">Error al cargar los pedidos</td>
      </tr>
    `;
    }
  }

  // Actualizar tarjetas de resumen

  function actualizarResumenPedidos() {
    document.getElementById("totalPedidos").textContent = pedidos.length;

    document.getElementById("pedidosPendientes").textContent = pedidos.filter(
      (pedido) => pedido.estado === "PENDIENTE",
    ).length;

    document.getElementById("pedidosRecibidos").textContent = pedidos.filter(
      (pedido) => pedido.estado === "RECIBIDO",
    ).length;

    document.getElementById("sucursalesPedidos").textContent = new Set(
      pedidos.map((pedido) => pedido.id_sucursal),
    ).size;
  }

  // Mostrar y filtrar pedidos

  function mostrarPedidos() {
    const texto = buscarPedido.value.toLowerCase().trim();
    const sucursal = filtroSucursalPedido.value;
    const estado = filtroEstadoPedido.value;

    const pedidosFiltrados = pedidos.filter((pedido) => {
      const coincideBusqueda =
        String(pedido.id_pedido).includes(texto) ||
        pedido.proveedor.toLowerCase().includes(texto) ||
        pedido.refaccion.toLowerCase().includes(texto) ||
        pedido.sucursal.toLowerCase().includes(texto);

      const coincideSucursal =
        sucursal === "todas" || String(pedido.id_sucursal) === sucursal;

      const coincideEstado = estado === "todos" || pedido.estado === estado;

      return coincideBusqueda && coincideSucursal && coincideEstado;
    });

    tablaPedidos.innerHTML = "";

    pedidosFiltrados.forEach((pedido) => {
      const fila = document.createElement("tr");

      const valores = [
        pedido.id_pedido,
        pedido.sucursal,
        pedido.proveedor,
        pedido.refaccion,
        pedido.cantidad,
        new Date(pedido.fecha).toLocaleDateString("es-MX"),
        pedido.estado,
      ];

      valores.forEach((valor, indice) => {
        const celda = document.createElement("td");

        if (indice === 6) {
          const estado = document.createElement("span");

          estado.textContent = valor;

          if (valor === "PENDIENTE") {
            estado.classList.add("estado-pendiente");
          } else if (valor === "SOLICITADO") {
            estado.classList.add("estado-solicitado");
          } else if (valor === "RECIBIDO") {
            estado.classList.add("estado-recibido");
          } else if (valor === "CANCELADO") {
            estado.classList.add("estado-cancelado");
          }

          celda.appendChild(estado);
        } else {
          celda.textContent = valor;
        }

        fila.appendChild(celda);
      });

      // Columna de acciones
      const celdaAcciones = document.createElement("td");
      celdaAcciones.classList.add("acciones-pedido");

      if (pedido.estado === "PENDIENTE") {
        celdaAcciones.appendChild(
          crearBotonPedido("Solicitar", "SOLICITADO", pedido),
        );

        celdaAcciones.appendChild(
          crearBotonPedido("Cancelar", "CANCELADO", pedido),
        );
      } else if (pedido.estado === "SOLICITADO") {
        celdaAcciones.appendChild(
          crearBotonPedido("Recibir", "RECIBIDO", pedido),
        );

        celdaAcciones.appendChild(
          crearBotonPedido("Cancelar", "CANCELADO", pedido),
        );
      } else {
        celdaAcciones.textContent = "—";
      }

      fila.appendChild(celdaAcciones);
      tablaPedidos.appendChild(fila);
    });

    if (pedidosFiltrados.length === 0) {
      tablaPedidos.innerHTML = `
      <tr>
        <td colspan="8">No se encontraron pedidos</td>
      </tr>
    `;
    }

    document.getElementById("totalRegistrosPedidos").textContent =
      `Mostrando ${pedidosFiltrados.length} registros`;
  }

  // Crear botones de acciones de pedidos

  function crearBotonPedido(texto, estado, pedido) {
    const boton = document.createElement("button");

    boton.type = "button";
    boton.textContent = texto;

    boton.classList.add("btn-accion-pedido", `btn-${texto.toLowerCase()}`);

    boton.addEventListener("click", async () => {
      boton.disabled = true;

      try {
        await cambiarEstadoPedido(pedido, estado);
      } finally {
        boton.disabled = false;
      }
    });

    return boton;
  }

  // Cambiar estado del pedido

  async function cambiarEstadoPedido(pedido, estado) {
    const confirmar = confirm(
      `¿Deseas cambiar el pedido #${pedido.id_pedido} a ${estado}?`,
    );

    if (!confirmar) {
      return;
    }

    try {
      const respuesta = await fetch(
        `${API_PEDIDOS}/${pedido.id_sucursal}/${pedido.id_pedido}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ estado }),
        },
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.mensaje);
      }

      alert(datos.mensaje);

      await cargarPedidos();
    } catch (error) {
      alert(error.message);
      console.error(error);
    }
  }

  // Eventos del módulo de pedidos

  if (tablaPedidos) {
    cargarPedidos();

    buscarPedido.addEventListener("input", mostrarPedidos);

    filtroSucursalPedido.addEventListener("change", mostrarPedidos);

    filtroEstadoPedido.addEventListener("change", mostrarPedidos);
  }

  // Eventos para registrar la venta
  if (formNuevaVenta && btnRegistrarVenta) {
    formNuevaVenta.addEventListener("submit", registrarNuevaVenta);

    sucursalNuevaVenta.addEventListener("change", validarNuevaVenta);

    clienteNuevaVenta.addEventListener("change", validarNuevaVenta);

    vehiculoNuevaVenta.addEventListener("change", validarNuevaVenta);
  }

  // ==========================================
  // FORMULARIO DE NUEVO PEDIDO
  // ==========================================

  const modalNuevoPedido = document.getElementById("modalNuevoPedido");
  const btnNuevoPedido = document.getElementById("btnNuevoPedido");
  const btnCancelarPedido = document.getElementById("btnCancelarPedido");
  const formNuevoPedido = document.getElementById("formNuevoPedido");

  const pedidoSucursal = document.getElementById("pedidoSucursal");
  const pedidoProveedor = document.getElementById("pedidoProveedor");
  const pedidoRefaccion = document.getElementById("pedidoRefaccion");
  const pedidoCantidad = document.getElementById("pedidoCantidad");
  const btnGuardarPedido = document.getElementById("btnGuardarPedido");

  let catalogoRefaccionesPedido = [];

  // Verificar que estamos en la página de pedidos
  if (modalNuevoPedido && btnNuevoPedido && formNuevoPedido) {
    // Abrir formulario
    btnNuevoPedido.addEventListener("click", () => {
      formNuevoPedido.reset();

      pedidoProveedor.innerHTML =
        '<option value="">Seleccionar proveedor</option>';

      pedidoRefaccion.innerHTML =
        '<option value="">Seleccionar refacción</option>';

      catalogoRefaccionesPedido = [];

      pedidoProveedor.disabled = true;
      pedidoRefaccion.disabled = true;

      modalNuevoPedido.showModal();
      if (!esAdministrador) pedidoSucursal.dispatchEvent(new Event("change"));
    });

    // Cerrar formulario
    btnCancelarPedido.addEventListener("click", () => {
      modalNuevoPedido.close();
    });

    // Cargar catálogos al seleccionar sucursal
    pedidoSucursal.addEventListener("change", async () => {
      const sucursal = pedidoSucursal.value;

      pedidoProveedor.innerHTML =
        '<option value="">Seleccionar proveedor</option>';

      pedidoRefaccion.innerHTML =
        '<option value="">Seleccionar refacción</option>';

      catalogoRefaccionesPedido = [];

      pedidoProveedor.disabled = true;
      pedidoRefaccion.disabled = true;

      if (!sucursal) return;

      try {
        const [respuestaProveedores, respuestaRefacciones] = await Promise.all([
          fetch(`/api/proveedores/${sucursal}`),
          fetch(`/api/refacciones/${sucursal}`),
        ]);

        if (!respuestaProveedores.ok || !respuestaRefacciones.ok) {
          throw new Error("Error al consultar los catálogos");
        }

        const datosProveedores = await respuestaProveedores.json();
        const datosRefacciones = await respuestaRefacciones.json();

        // Evitar mostrar datos de otra sucursal
        if (pedidoSucursal.value !== sucursal) return;

        const proveedores = Array.isArray(datosProveedores)
          ? datosProveedores
          : datosProveedores.value;

        catalogoRefaccionesPedido = Array.isArray(datosRefacciones)
          ? datosRefacciones
          : datosRefacciones.value;

        proveedores.forEach((proveedor) => {
          const opcion = document.createElement("option");

          opcion.value = proveedor.id_proveedor;
          opcion.textContent = proveedor.nombre;

          pedidoProveedor.appendChild(opcion);
        });

        pedidoProveedor.disabled = false;
      } catch (error) {
        console.error(error);
        alert("Error al cargar proveedores y refacciones");
      }
    });

    // Filtrar refacciones por proveedor
    pedidoProveedor.addEventListener("change", () => {
      const proveedor = pedidoProveedor.value;

      pedidoRefaccion.innerHTML =
        '<option value="">Seleccionar refacción</option>';

      const refaccionesFiltradas = catalogoRefaccionesPedido.filter(
        (refaccion) => String(refaccion.id_proveedor) === proveedor,
      );

      refaccionesFiltradas.forEach((refaccion) => {
        const opcion = document.createElement("option");

        opcion.value = refaccion.id_refaccion;
        opcion.textContent = refaccion.nombre;

        pedidoRefaccion.appendChild(opcion);
      });

      pedidoRefaccion.disabled = !proveedor;
    });

    // Registrar pedido
    formNuevoPedido.addEventListener("submit", async (e) => {
      e.preventDefault();

      const sucursal = pedidoSucursal.value;

      const datos = {
        id_proveedor: Number(pedidoProveedor.value),
        id_refaccion: Number(pedidoRefaccion.value),
        cantidad: Number(pedidoCantidad.value),
      };

      if (
        !sucursal ||
        !datos.id_proveedor ||
        !datos.id_refaccion ||
        !Number.isInteger(datos.cantidad) ||
        datos.cantidad <= 0
      ) {
        alert("Completa correctamente todos los campos");
        return;
      }

      btnGuardarPedido.disabled = true;

      try {
        const respuesta = await fetch(`/api/pedidos/${sucursal}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(resultado.mensaje);
        }

        alert("Pedido registrado correctamente");

        modalNuevoPedido.close();
        formNuevoPedido.reset();

        await cargarPedidos();
      } catch (error) {
        console.error(error);
        alert(error.message);
      } finally {
        btnGuardarPedido.disabled = false;
      }
    });
  }

  // ==========================================
  // MÓDULO DE PROVEEDORES
  // ==========================================

  const API_PROVEEDORES = "/api/proveedores";

  const tablaProveedores = document.getElementById("tablaProveedores");
  const buscarProveedor = document.getElementById("buscarProveedor");

  let proveedores = [];
  let nodosConsultadosProveedores = 0;

  // Cargar proveedores de los tres nodos
  async function cargarProveedores() {
    try {
      const respuestas = await Promise.all(
        nodosPermitidos.map((id) => fetch(`${API_PROVEEDORES}/${id}`)),
      );

      if (respuestas.some((respuesta) => !respuesta.ok)) {
        throw new Error("Error al consultar los nodos");
      }

      const datos = await Promise.all(
        respuestas.map((respuesta) => respuesta.json()),
      );

      nodosConsultadosProveedores = datos.length;

      // Evitar proveedores duplicados
      const proveedoresUnicos = new Map();

      datos.flat().forEach((proveedor) => {
        if (!proveedoresUnicos.has(proveedor.id_proveedor)) {
          proveedoresUnicos.set(proveedor.id_proveedor, proveedor);
        }
      });

      proveedores = Array.from(proveedoresUnicos.values());

      proveedores.sort((a, b) => a.id_proveedor - b.id_proveedor);

      actualizarResumenProveedores();
      mostrarProveedores();
    } catch (error) {
      console.error("Error al cargar proveedores:", error);
      alert("No se pudieron cargar los proveedores");
    }
  }

  // Actualizar tarjetas de indicadores
  function actualizarResumenProveedores() {
    document.getElementById("totalProveedores").textContent =
      proveedores.length;

    document.getElementById("proveedoresTelefono").textContent =
      proveedores.filter((p) => p.telefono?.trim()).length;

    document.getElementById("proveedoresCorreo").textContent =
      proveedores.filter((p) => p.correo?.trim()).length;

    document.getElementById("nodosProveedores").textContent =
      nodosConsultadosProveedores;
  }

  // Mostrar proveedores en la tabla
  function mostrarProveedores() {
    const busqueda = buscarProveedor.value.toLowerCase().trim();

    const proveedoresFiltrados = proveedores.filter((proveedor) =>
      [
        proveedor.id_proveedor,
        proveedor.nombre,
        proveedor.telefono,
        proveedor.correo,
      ].some((valor) =>
        String(valor ?? "")
          .toLowerCase()
          .includes(busqueda),
      ),
    );

    tablaProveedores.innerHTML = "";

    proveedoresFiltrados.forEach((proveedor) => {
      const fila = document.createElement("tr");

      const valores = [
        proveedor.id_proveedor,
        proveedor.nombre,
        proveedor.telefono || "Sin teléfono",
        proveedor.correo || "Sin correo",
      ];

      valores.forEach((valor) => {
        const celda = document.createElement("td");
        celda.textContent = valor;
        fila.appendChild(celda);
      });

      // Columna de acciones
      const celdaAcciones = document.createElement("td");

      const botonEditar = document.createElement("button");

      botonEditar.type = "button";
      botonEditar.className = "btn-editar";
      botonEditar.innerHTML = '<i class="bi bi-pencil"></i> Editar';
      botonEditar.disabled = !esAdministrador;
      botonEditar.addEventListener("click", () => {
        abrirModalProveedor(proveedor);
      });

      celdaAcciones.appendChild(botonEditar);
      agregarBotonEliminar(celdaAcciones, `/api/proveedores/${proveedor.id_proveedor}`, proveedor.nombre, () => location.reload());
      fila.appendChild(celdaAcciones);

      tablaProveedores.appendChild(fila);
    });

    document.getElementById("totalRegistrosProveedores").textContent =
      `Mostrando ${proveedoresFiltrados.length} proveedores`;
  }

  // Ejecutar únicamente en la página de proveedores
  if (tablaProveedores && buscarProveedor) {
    buscarProveedor.addEventListener("input", mostrarProveedores);

    cargarProveedores();
  }

  // ==========================================
  // REGISTRAR Y EDITAR PROVEEDORES
  // ==========================================

  const modalProveedor = document.getElementById("modalProveedor");
  const formProveedor = document.getElementById("formProveedor");

  const btnNuevoProveedor = document.getElementById("btnNuevoProveedor");
  if (btnNuevoProveedor && !esAdministrador) btnNuevoProveedor.hidden = true;
  const btnCancelarProveedor = document.getElementById("btnCancelarProveedor");
  const btnGuardarProveedor = document.getElementById("btnGuardarProveedor");

  const idProveedor = document.getElementById("idProveedor");
  const nombreProveedor = document.getElementById("nombreProveedor");
  const telefonoProveedor = document.getElementById("telefonoProveedor");
  const correoProveedor = document.getElementById("correoProveedor");

  const tituloModalProveedor = document.getElementById("tituloModalProveedor");
  const descripcionModalProveedor = document.getElementById(
    "descripcionModalProveedor",
  );

  // Abrir formulario para registrar o editar
  function abrirModalProveedor(proveedor = null) {
    formProveedor.reset();

    if (proveedor) {
      tituloModalProveedor.textContent = "Editar proveedor";

      descripcionModalProveedor.textContent =
        "Modifique los datos del proveedor.";

      idProveedor.value = proveedor.id_proveedor;
      nombreProveedor.value = proveedor.nombre;
      telefonoProveedor.value = proveedor.telefono || "";
      correoProveedor.value = proveedor.correo || "";

      btnGuardarProveedor.textContent = "Guardar cambios";
    } else {
      tituloModalProveedor.textContent = "Nuevo proveedor";

      descripcionModalProveedor.textContent =
        "Complete los datos para registrar un proveedor.";

      idProveedor.value = "";

      btnGuardarProveedor.textContent = "Guardar proveedor";
    }

    modalProveedor.showModal();
  }

  // Ejecutar únicamente en la página de proveedores
  if (modalProveedor && formProveedor && btnNuevoProveedor) {
    // Nuevo proveedor
    btnNuevoProveedor.addEventListener("click", () => {
      abrirModalProveedor();
    });

    // Cancelar formulario
    btnCancelarProveedor.addEventListener("click", () => {
      modalProveedor.close();
    });

    // Guardar proveedor
    formProveedor.addEventListener("submit", async (evento) => {
      evento.preventDefault();

      const id = idProveedor.value;

      const datos = {
        nombre: nombreProveedor.value.trim(),
        telefono: telefonoProveedor.value.trim(),
        correo: correoProveedor.value.trim(),
      };

      if (!datos.nombre) {
        alert("Ingrese el nombre del proveedor");
        return;
      }

      const url = id ? `${API_PROVEEDORES}/${id}` : API_PROVEEDORES;

      const metodo = id ? "PUT" : "POST";

      btnGuardarProveedor.disabled = true;

      try {
        const respuesta = await fetch(url, {
          method: metodo,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          if (respuesta.status === 503) {
            modalProveedor.close();
            await cargarProveedores();

            alert(
              "Sincronización incompleta. No repita la operación hasta verificar los tres nodos.",
            );

            return;
          }

          throw new Error(resultado.error || "Error al guardar proveedor");
        }

        alert(resultado.mensaje);

        modalProveedor.close();
        formProveedor.reset();

        await cargarProveedores();
      } catch (error) {
        console.error("Error:", error);
        alert(error.message);
      } finally {
        btnGuardarProveedor.disabled = false;
      }
    });
  }

  // ==========================================
  // MÓDULO DE SUCURSALES
  // ==========================================

  if (document.getElementById("tablaSucursales")) {
    const tablaSucursales = document.getElementById("tablaSucursales");
    const buscarSucursal = document.getElementById("buscarSucursal");
    const btnActualizar = document.getElementById("btnActualizarSucursales");

    const nodosSucursales = [
      { id: 1, puerto: obtenerPuerto(1) },
      { id: 2, puerto: obtenerPuerto(2) },
      { id: 3, puerto: obtenerPuerto(3) },
    ].filter((n) => nodosPermitidos.includes(n.id));

    let listaSucursales = [];

    // Consultar las sucursales de los tres nodos
    async function cargarSucursales() {
      btnActualizar.disabled = true;

      try {
        const resultados = await Promise.allSettled(
          nodosSucursales.map(async (nodo) => {
            const respuesta = await fetch(`/api/sucursales/${nodo.id}`, {
              signal: AbortSignal.timeout(5000),
            });

            if (!respuesta.ok) {
              throw new Error("Error de conexión");
            }

            return await respuesta.json();
          }),
        );

        const sucursalesUnicas = new Map();

        // Evitar registros duplicados
        resultados.forEach((resultado) => {
          if (resultado.status === "fulfilled") {
            resultado.value.forEach((sucursal) => {
              sucursalesUnicas.set(sucursal.id_sucursal, sucursal);
            });
          }
        });

        // Asignar el estado de cada nodo
        listaSucursales = nodosSucursales.map((nodo, indice) => {
          const sucursal = sucursalesUnicas.get(nodo.id);

          return {
            id_sucursal: nodo.id,
            nombre: sucursal?.nombre || "No disponible",
            direccion: sucursal?.direccion || "-",
            telefono: sucursal?.telefono || "-",
            nodo: nodo.id,
            puerto: nodo.puerto,
            conectado: resultados[indice].status === "fulfilled",
          };
        });

        // Actualizar indicadores
        const conectados = listaSucursales.filter(
          (sucursal) => sucursal.conectado,
        ).length;

        document.getElementById("totalSucursales").textContent =
          sucursalesUnicas.size;

        document.getElementById("totalNodosSucursales").textContent =
          nodosSucursales.length;

        document.getElementById("nodosConectadosSucursales").textContent =
          conectados;

        document.getElementById("nodosDesconectadosSucursales").textContent =
          nodosSucursales.length - conectados;

        filtrarSucursales();
      } catch (error) {
        console.error("Error al cargar sucursales:", error);
      } finally {
        btnActualizar.disabled = false;
      }
    }

    // Mostrar sucursales en la tabla
    function mostrarSucursales(sucursales) {
      tablaSucursales.innerHTML = "";

      sucursales.forEach((sucursal) => {
        const fila = document.createElement("tr");

        const valores = [
          sucursal.id_sucursal,
          sucursal.nombre,
          sucursal.direccion,
          sucursal.telefono,
          `Nodo ${sucursal.nodo}`,
          sucursal.puerto,
        ];

        valores.forEach((valor) => {
          const celda = document.createElement("td");
          celda.textContent = valor;
          fila.appendChild(celda);
        });

        const celdaEstado = document.createElement("td");
        const estado = document.createElement("span");

        estado.className = sucursal.conectado
          ? "estado-nodo conectado"
          : "estado-nodo desconectado";

        estado.textContent = sucursal.conectado
          ? "â— Conectado"
          : "â— Desconectado";

        celdaEstado.appendChild(estado);
        fila.appendChild(celdaEstado);
        tablaSucursales.appendChild(fila);
      });

      if (sucursales.length === 0) {
        tablaSucursales.innerHTML = `
        <tr>
          <td colspan="7">No se encontraron sucursales</td>
        </tr>
      `;
      }

      document.getElementById("totalRegistrosSucursales").textContent =
        `Mostrando ${sucursales.length} sucursales`;
    }

    // Buscar sucursales
    function filtrarSucursales() {
      const texto = buscarSucursal.value.toLowerCase().trim();

      const filtradas = listaSucursales.filter((sucursal) =>
        [
          sucursal.id_sucursal,
          sucursal.nombre,
          sucursal.direccion,
          sucursal.telefono,
          `Nodo ${sucursal.nodo}`,
          sucursal.puerto,
          sucursal.conectado ? "Conectado" : "Desconectado",
        ].some((valor) => String(valor).toLowerCase().includes(texto)),
      );

      mostrarSucursales(filtradas);
    }

    // Eventos
    buscarSucursal.addEventListener("input", filtrarSucursales);

    btnActualizar.addEventListener("click", cargarSucursales);

    // Cargar información al abrir la página
    cargarSucursales();
  }

  // ==========================================
  // BASES DE DATOS
  // ==========================================

  if (document.getElementById("contenedorBasesDatos")) {
    const contenedor = document.getElementById("contenedorBasesDatos");

    const sucursalesBD = [
      { id: 1, nombre: "Villahermosa", puerto: obtenerPuerto(1) },
      { id: 2, nombre: "Teapa", puerto: obtenerPuerto(2) },
      { id: 3, nombre: "Tacotalpa", puerto: obtenerPuerto(3) },
    ];

    async function consultarBaseDatos(sucursal) {
      try {
        const respuesta = await fetch(`/api/bases-datos/${sucursal.id}`, {
          signal: AbortSignal.timeout(8000),
        });

        if (!respuesta.ok) {
          throw new Error("Base de datos no disponible");
        }

        const datos = await respuesta.json();

        return {
          ...sucursal,
          ...datos,
          conectado: true,
        };
      } catch (error) {
        return {
          ...sucursal,
          base_datos: `refacciones_sucursal_${sucursal.id}`,
          conectado: false,
        };
      }
    }

    async function cargarBasesDatos() {
      const boton = document.getElementById("btnActualizarBasesDatos");

      boton.disabled = true;
      contenedor.textContent = "Consultando bases de datos...";

      try {
        const basesDatos = await Promise.all(
          sucursalesBD.map(consultarBaseDatos),
        );

        mostrarBasesDatos(basesDatos);
        actualizarResumenBD(basesDatos);
      } finally {
        boton.disabled = false;
      }
    }

    function mostrarBasesDatos(basesDatos) {
      contenedor.innerHTML = "";

      basesDatos.forEach((bd) => {
        const tarjeta = document.createElement("div");

        tarjeta.className = "tarjeta-base-datos";

        tarjeta.innerHTML = `
        <div class="encabezado-base-datos">
          <div class="identidad-base-datos">
            <i class="bi bi-database"></i>

            <div>
              <h3>${bd.nombre} - Nodo ${bd.id}</h3>
              <p>${bd.base_datos}</p>
            </div>
          </div>

          <span class="${
            bd.conectado ? "estado-bd-conectado" : "estado-bd-desconectado"
          }">
            â— ${bd.conectado ? "Conectado" : "Desconectado"}
          </span>
        </div>

        <div class="detalles-base-datos">
          <div>
            <p>Motor</p>
            <strong>PostgreSQL</strong>
          </div>

          <div>
            <p>Versión</p>
            <strong>
              ${bd.conectado ? bd.version.split(" ")[0] : "No disponible"}
            </strong>
          </div>

          <div>
            <p>Puerto</p>
            <strong>${bd.puerto}</strong>
          </div>

          <div>
            <p>Tamaño</p>
            <strong>
              ${bd.conectado ? bd.tamano : "No disponible"}
            </strong>
          </div>

          <div>
            <p>Tablas públicas</p>
            <strong>
              ${bd.conectado ? bd.tablas : "No disponible"}
            </strong>
          </div>

          <div>
            <p>Conexiones activas visibles</p>
            <strong>
              ${bd.conectado ? bd.conexiones_activas : "No disponible"}
            </strong>
          </div>
        </div>
      `;

        contenedor.appendChild(tarjeta);
      });

      document.getElementById("totalRegistrosBD").textContent =
        `Mostrando ${basesDatos.length} bases de datos`;
    }

    function actualizarResumenBD(basesDatos) {
      const disponibles = basesDatos.filter((bd) => bd.conectado);

      const totalTablas = disponibles.reduce(
        (total, bd) => total + Number(bd.tablas),
        0,
      );

      const totalBytes = disponibles.reduce(
        (total, bd) => total + Number(bd.tamano_bytes),
        0,
      );

      const totalMiB = totalBytes / (1024 * 1024);

      document.getElementById("totalBasesDatos").textContent =
        basesDatos.length;

      document.getElementById("basesDatosDisponibles").textContent =
        disponibles.length;

      document.getElementById("totalTablasBD").textContent = totalTablas;

      document.getElementById("almacenamientoTotalBD").textContent =
        `${totalMiB.toFixed(2)} MiB`;
    }

    document
      .getElementById("btnActualizarBasesDatos")
      .addEventListener("click", cargarBasesDatos);

    cargarBasesDatos();
  }

  // ==================== MONITOREO ====================

  async function cargarMonitoreo() {
    const tabla = document.getElementById("tablaMonitoreo");

    if (!tabla) return;

    const grafica = document.getElementById("graficaMonitoreo");
    const ultimaConsulta = document.getElementById("ultimaConsultaMonitoreo");
    const boton = document.getElementById("btnActualizarMonitoreo");

    if (boton.disabled) return;

    boton.disabled = true;

    try {
      const respuesta = await fetch("/api/monitoreo");

      if (!respuesta.ok) {
        throw new Error("Error al consultar el monitoreo");
      }

      const datos = await respuesta.json();

      // Actualizar tarjetas de resumen
      document.getElementById("totalNodosMonitoreo").textContent =
        datos.total_nodos;

      document.getElementById("nodosConectadosMonitoreo").textContent =
        datos.nodos_conectados;

      document.getElementById("nodosDesconectadosMonitoreo").textContent =
        datos.nodos_desconectados;

      document.getElementById("disponibilidadMonitoreo").textContent =
        `${datos.disponibilidad}%`;

      // Limpiar tabla y gráfica
      tabla.innerHTML = "";
      grafica.innerHTML = "";

      // Obtener el mayor tiempo de respuesta
      const tiempoMaximo = Math.max(
        1,
        ...datos.nodos.map((nodo) =>
          nodo.estado === "Conectado" ? Number(nodo.tiempo_respuesta) || 0 : 0,
        ),
      );

      datos.nodos.forEach((nodo) => {
        const conectado = nodo.estado === "Conectado";

        const tiempo = conectado
          ? `${Number(nodo.tiempo_respuesta).toFixed(2)} ms`
          : "No disponible";

        const claseEstado = conectado
          ? "monitoreo-conectado"
          : "monitoreo-desconectado";

        // Mostrar información en la tabla
        tabla.innerHTML += `
        <tr>
          <td>${nodo.id}</td>
          <td>${nodo.sucursal}</td>
          <td>${nodo.nodo}</td>
          <td>${nodo.puerto}</td>
          <td>${tiempo}</td>
          <td>
            <span class="${claseEstado}">
              â— ${nodo.estado}
            </span>
          </td>
        </tr>
      `;

        // Calcular el ancho de cada barra
        const porcentaje = conectado
          ? (Number(nodo.tiempo_respuesta) / tiempoMaximo) * 100
          : 0;

        // Mostrar gráfica
        grafica.innerHTML += `
        <div class="monitoreo-fila">
          <div class="monitoreo-etiqueta">
            <span>${nodo.sucursal} - ${nodo.nodo}</span>
            <strong>${tiempo}</strong>
          </div>

          <div class="monitoreo-barra">
            <div
              class="monitoreo-progreso"
              style="width: ${porcentaje}%"
            ></div>
          </div>
        </div>
      `;
      });

      // Mostrar fecha y hora de la última consulta
      ultimaConsulta.textContent =
        "Ãšltima consulta: " +
        new Date(datos.ultima_consulta).toLocaleString("es-MX");
    } catch (error) {
      console.error("Error de monitoreo:", error);

      tabla.innerHTML = `
      <tr>
        <td colspan="6">
          No se pudo consultar el estado de los nodos.
        </td>
      </tr>
    `;

      grafica.innerHTML = "";

      document.getElementById("totalNodosMonitoreo").textContent = "--";
      document.getElementById("nodosConectadosMonitoreo").textContent = "--";
      document.getElementById("nodosDesconectadosMonitoreo").textContent = "--";
      document.getElementById("disponibilidadMonitoreo").textContent = "--%";

      ultimaConsulta.textContent = "Error de comunicación con el servidor";
    } finally {
      boton.disabled = false;
    }
  }

  // Inicializar módulo de monitoreo
  ejecutarAlListo(() => {
    const tabla = document.getElementById("tablaMonitoreo");

    if (tabla) {
      cargarMonitoreo();

      document
        .getElementById("btnActualizarMonitoreo")
        .addEventListener("click", cargarMonitoreo);

      // Actualizar automáticamente cada 10 segundos
      setInterval(cargarMonitoreo, 10000);
    }
  });

  // ==========================================
  // MÓDULO DE AUDITORÃA
  // ==========================================

  if (document.getElementById("tablaAuditoria")) {
    let eventosAuditoria = [];
    let nodosFallidosAuditoria = [];

    const sucursalesAuditoria = [
      { id: 1, nombre: "Villahermosa" },
      { id: 2, nombre: "Teapa" },
      { id: 3, nombre: "Tacotalpa" },
    ];

    async function cargarAuditoria() {
      const boton = document.getElementById("actualizarAuditoria");
      boton.disabled = true;

      document.getElementById("estadoAuditoria").textContent =
        "Consultando registros de auditoría...";

      try {
        const resultados = await Promise.allSettled(
          sucursalesAuditoria.map(async (sucursal) => {
            const respuesta = await fetch(`/api/auditoria/${sucursal.id}`);

            if (!respuesta.ok) {
              throw new Error(`Error en ${sucursal.nombre}`);
            }

            const datos = await respuesta.json();

            return datos.map((evento) => ({
              ...evento,
              id_sucursal: sucursal.id,
              sucursal: sucursal.nombre,
            }));
          }),
        );

        eventosAuditoria = [];
        nodosFallidosAuditoria = [];

        resultados.forEach((resultado, indice) => {
          if (resultado.status === "fulfilled") {
            eventosAuditoria.push(...resultado.value);
          } else {
            nodosFallidosAuditoria.push(sucursalesAuditoria[indice].nombre);
          }
        });

        eventosAuditoria.sort(
          (a, b) =>
            new Date(b.fecha_hora) - new Date(a.fecha_hora) ||
            Number(b.id_evento) - Number(a.id_evento),
        );

        actualizarResumenAuditoria();
        cargarFiltroTablasAuditoria();
        mostrarAuditoria();
        actualizarAlertaAuditoria();
      } catch (error) {
        console.error("Error al cargar auditoría:", error);

        document.getElementById("estadoAuditoria").textContent =
          "Error al consultar los registros de auditoría";
      } finally {
        boton.disabled = false;
      }
    }

    // Mostrar alerta de conexión de auditoría

    function actualizarAlertaAuditoria() {
      const alerta = document.getElementById("alertaAuditoria");
      const mensaje = document.getElementById("mensajeAlertaAuditoria");

      if (nodosFallidosAuditoria.length === 0) {
        alerta.hidden = true;
        mensaje.textContent = "";
      } else {
        alerta.hidden = false;

        if (nodosFallidosAuditoria.length === sucursalesAuditoria.length) {
          mensaje.textContent =
            "No se pudieron consultar los registros de ningún nodo.";
        } else {
          mensaje.textContent =
            "No se pudieron consultar las sucursales: " +
            nodosFallidosAuditoria.join(", ") +
            ". Se muestran únicamente los registros de los nodos consultados correctamente.";
        }
      }
    }

    // Actualizar tarjetas de resumen

    function actualizarResumenAuditoria() {
      document.getElementById("totalEventos").textContent =
        eventosAuditoria.length;

      document.getElementById("totalInserciones").textContent =
        eventosAuditoria.filter(
          (evento) => evento.operacion === "INSERT",
        ).length;

      document.getElementById("totalActualizaciones").textContent =
        eventosAuditoria.filter(
          (evento) => evento.operacion === "UPDATE",
        ).length;

      document.getElementById("totalEliminaciones").textContent =
        eventosAuditoria.filter(
          (evento) => evento.operacion === "DELETE",
        ).length;
    }

    // Cargar tablas disponibles en el filtro

    function cargarFiltroTablasAuditoria() {
      const filtro = document.getElementById("filtroTablaAuditoria");
      const seleccionAnterior = filtro.value;

      const tablas = [
        ...new Set(eventosAuditoria.map((evento) => evento.tabla_afectada)),
      ].sort();

      filtro.replaceChildren(new Option("Todas las tablas", "todas"));

      tablas.forEach((tabla) => {
        filtro.add(new Option(tabla, tabla));
      });

      if (tablas.includes(seleccionAnterior)) {
        filtro.value = seleccionAnterior;
      }
    }

    // Mostrar y filtrar registros

    function mostrarAuditoria() {
      const tabla = document.getElementById("tablaAuditoria");

      const busqueda = document
        .getElementById("buscarAuditoria")
        .value.toLowerCase()
        .trim();

      const sucursal = document.getElementById("filtroSucursalAuditoria").value;

      const operacion = document.getElementById(
        "filtroOperacionAuditoria",
      ).value;

      const tablaSeleccionada = document.getElementById(
        "filtroTablaAuditoria",
      ).value;

      const eventosFiltrados = eventosAuditoria.filter((evento) => {
        const texto = [
          evento.id_evento,
          evento.sucursal,
          evento.usuario_bd,
          evento.tabla_afectada,
          evento.operacion,
          evento.id_registro,
        ]
          .join(" ")
          .toLowerCase();

        return (
          texto.includes(busqueda) &&
          (sucursal === "todas" || String(evento.id_sucursal) === sucursal) &&
          (operacion === "todas" || evento.operacion === operacion) &&
          (tablaSeleccionada === "todas" ||
            evento.tabla_afectada === tablaSeleccionada)
        );
      });

      tabla.replaceChildren();

      if (eventosFiltrados.length === 0) {
        const fila = tabla.insertRow();
        const celda = fila.insertCell();

        celda.colSpan = 8;
        celda.textContent = "No hay registros disponibles";
      }

      eventosFiltrados.forEach((evento) => {
        const fila = tabla.insertRow();

        const valores = [
          evento.id_evento,
          new Date(evento.fecha_hora).toLocaleString("es-MX"),
          evento.sucursal,
          evento.usuario_bd,
          evento.tabla_afectada,
        ];

        valores.forEach((valor) => {
          const celda = fila.insertCell();
          celda.textContent = valor;
        });

        // Operación

        const celdaOperacion = fila.insertCell();
        const etiqueta = document.createElement("span");

        etiqueta.className =
          "auditoria-operacion auditoria-" + evento.operacion.toLowerCase();

        etiqueta.textContent = evento.operacion;

        celdaOperacion.appendChild(etiqueta);

        // ID del registro afectado

        const celdaRegistro = fila.insertCell();
        celdaRegistro.textContent = evento.id_registro ?? "--";

        // Botón para consultar detalles

        const celdaDetalles = fila.insertCell();
        const boton = document.createElement("button");

        boton.type = "button";
        boton.className = "btn-detalle-auditoria";
        boton.innerHTML = '<i class="bi bi-eye"></i> Ver';

        boton.addEventListener("click", () => {
          mostrarDetalleAuditoria(evento);
        });

        celdaDetalles.appendChild(boton);
      });

      let mensaje =
        `Mostrando ${eventosFiltrados.length} de ` +
        `${eventosAuditoria.length} registros`;

      if (nodosFallidosAuditoria.length > 0) {
        mensaje +=
          " | Consulta incompleta. Nodos no disponibles: " +
          nodosFallidosAuditoria.join(", ");
      }

      document.getElementById("estadoAuditoria").textContent = mensaje;
    }

    // Mostrar detalles de un evento

    function mostrarDetalleAuditoria(evento) {
      document.getElementById("informacionEventoAuditoria").textContent =
        `Evento #${evento.id_evento} | ${evento.sucursal} | ` +
        `${evento.tabla_afectada} | ${evento.operacion}`;

      document.getElementById("datosAnterioresAuditoria").textContent =
        evento.datos_anteriores === null
          ? "No existen datos anteriores"
          : JSON.stringify(evento.datos_anteriores, null, 2);

      document.getElementById("datosNuevosAuditoria").textContent =
        evento.datos_nuevos === null
          ? "No existen datos nuevos"
          : JSON.stringify(evento.datos_nuevos, null, 2);

      document.getElementById("modalAuditoria").showModal();
    }

    // Eventos de los filtros

    document
      .getElementById("buscarAuditoria")
      .addEventListener("input", mostrarAuditoria);

    document
      .getElementById("filtroSucursalAuditoria")
      .addEventListener("change", mostrarAuditoria);

    document
      .getElementById("filtroOperacionAuditoria")
      .addEventListener("change", mostrarAuditoria);

    document
      .getElementById("filtroTablaAuditoria")
      .addEventListener("change", mostrarAuditoria);

    // Botón actualizar

    document
      .getElementById("actualizarAuditoria")
      .addEventListener("click", cargarAuditoria);

    // Cerrar modal

    document
      .getElementById("cerrarModalAuditoria")
      .addEventListener("click", () => {
        document.getElementById("modalAuditoria").close();
      });

    // Cargar registros al abrir la página

    cargarAuditoria();
  }

  // ==================== MÓDULO DE REFACCIONES ====================

  const tablaRefacciones = document.getElementById("tablaRefacciones");

  if (tablaRefacciones) {
    const apiRefacciones = "/api";

    let refacciones = [];
    let catalogoCompleto = false;

    const buscarRefaccion = document.getElementById("buscarRefaccion");
    const estadoRefacciones = document.getElementById("estadoRefacciones");
    const modalRefaccion = document.getElementById("modalRefaccion");
    const formularioRefaccion = document.getElementById("formularioRefaccion");
    const nuevaRefaccion = document.getElementById("nuevaRefaccion");

    // Consultar datos de la API
    async function consultarAPIRefacciones(ruta) {
      const respuesta = await fetch(`${apiRefacciones}${ruta}`);

      if (!respuesta.ok) {
        throw new Error("Error al consultar " + ruta);
      }

      return await respuesta.json();
    }

    // Cargar refacciones de los tres nodos
    async function cargarRefacciones() {
      estadoRefacciones.textContent = "Cargando refacciones...";
      nuevaRefaccion.disabled = true;
      catalogoCompleto = false;

      const resultados = await Promise.allSettled(
        nodosPermitidos.map((id) =>
          consultarAPIRefacciones(`/refacciones/${id}`),
        ),
      );

      const registros = new Map();
      let nodosConsultados = 0;

      resultados.forEach((resultado) => {
        if (resultado.status === "fulfilled") {
          nodosConsultados++;

          resultado.value.forEach((refaccion) => {
            if (!registros.has(refaccion.id_refaccion)) {
              registros.set(refaccion.id_refaccion, refaccion);
            }
          });
        }
      });

      refacciones = Array.from(registros.values()).sort(
        (a, b) => a.id_refaccion - b.id_refaccion,
      );

      // Actualizar tarjetas
      document.getElementById("totalRefacciones").textContent =
        refacciones.length;

      document.getElementById("totalCategoriasRefacciones").textContent =
        new Set(refacciones.map((r) => r.id_categoria)).size;

      document.getElementById("totalProveedoresRefacciones").textContent =
        new Set(refacciones.map((r) => r.id_proveedor)).size;

      document.getElementById("nodosRefacciones").textContent =
        nodosConsultados;

      // Comprobar que los catálogos coincidan
      catalogoCompleto =
        nodosConsultados === 3 &&
        resultados.every(
          (resultado) =>
            JSON.stringify(resultado.value) ===
            JSON.stringify(resultados[0].value),
        );

      nuevaRefaccion.disabled = !catalogoCompleto;

      mostrarRefacciones();

      if (nodosConsultados === 0) {
        estadoRefacciones.textContent = "No se pudo conectar con los nodos.";
      } else if (nodosConsultados < nodosPermitidos.length) {
        estadoRefacciones.textContent =
          "Consulta parcial. Algunos nodos no están disponibles.";
      } else if (!esAdministrador) {
        estadoRefacciones.textContent =
          "Catálogo de tu sucursal (solo lectura).";
      } else if (!catalogoCompleto) {
        estadoRefacciones.textContent =
          "Los catálogos presentan diferencias entre los nodos.";
      } else {
        estadoRefacciones.textContent =
          "Refacciones consultadas correctamente.";
      }
    }

    // Mostrar refacciones en la tabla
    function mostrarRefacciones() {
      const busqueda = buscarRefaccion.value.toLowerCase().trim();

      const filtradas = refacciones.filter((refaccion) =>
        [
          refaccion.id_refaccion,
          refaccion.nombre,
          refaccion.descripcion,
          refaccion.categoria,
          refaccion.proveedor,
        ].some((valor) =>
          String(valor ?? "")
            .toLowerCase()
            .includes(busqueda),
        ),
      );

      tablaRefacciones.innerHTML = "";

      if (filtradas.length === 0) {
        const fila = tablaRefacciones.insertRow();
        const celda = fila.insertCell();

        celda.colSpan = 7;
        celda.textContent = "No se encontraron refacciones.";
        return;
      }

      filtradas.forEach((refaccion) => {
        const fila = tablaRefacciones.insertRow();

        const precio = Number(refaccion.precio).toLocaleString("es-MX", {
          style: "currency",
          currency: "MXN",
        });

        const valores = [
          refaccion.id_refaccion,
          refaccion.nombre,
          refaccion.descripcion || "Sin descripción",
          refaccion.categoria,
          refaccion.proveedor,
          precio,
        ];

        valores.forEach((valor) => {
          const celda = fila.insertCell();
          celda.textContent = valor;
        });

        const acciones = fila.insertCell();

        const botonEditar = document.createElement("button");

        botonEditar.type = "button";
        botonEditar.className = "btn-editar-categoria";
        botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i> Editar';
        botonEditar.disabled = !catalogoCompleto;

        botonEditar.addEventListener("click", () => {
          abrirModalRefaccion(refaccion);
        });

        acciones.appendChild(botonEditar);
        if (catalogoCompleto) agregarBotonEliminar(acciones, `/api/refacciones/${refaccion.id_refaccion}`, refaccion.nombre, () => location.reload());
      });
    }

    // Cargar categorías y proveedores
    async function cargarOpcionesRefaccion() {
      const [categorias, proveedores] = await Promise.all([
        consultarAPIRefacciones("/categorias/1"),
        consultarAPIRefacciones("/proveedores/1"),
      ]);

      const selectCategoria = document.getElementById("categoriaRefaccion");

      const selectProveedor = document.getElementById("proveedorRefaccion");

      selectCategoria.innerHTML =
        '<option value="">Seleccionar categoría</option>';

      selectProveedor.innerHTML =
        '<option value="">Seleccionar proveedor</option>';

      categorias.forEach((categoria) => {
        const opcion = document.createElement("option");

        opcion.value = categoria.id_categoria;
        opcion.textContent = categoria.nombre;

        selectCategoria.appendChild(opcion);
      });

      proveedores.forEach((proveedor) => {
        const opcion = document.createElement("option");

        opcion.value = proveedor.id_proveedor;
        opcion.textContent = proveedor.nombre;

        selectProveedor.appendChild(opcion);
      });
    }

    // Abrir modal para registrar o editar
    async function abrirModalRefaccion(refaccion = null) {
      if (!catalogoCompleto) return;

      formularioRefaccion.reset();

      document.getElementById("idRefaccion").value = "";
      document.getElementById("mensajeFormularioRefaccion").textContent = "";

      try {
        await cargarOpcionesRefaccion();

        const titulo = document.getElementById("tituloModalRefaccion");
        const campoStock = document.getElementById("campoStockMinimo");
        const stockMinimo = document.getElementById("stockMinimoRefaccion");

        if (refaccion) {
          titulo.textContent = "Editar refacción";

          document.getElementById("idRefaccion").value = refaccion.id_refaccion;

          document.getElementById("nombreRefaccion").value = refaccion.nombre;

          document.getElementById("descripcionRefaccion").value =
            refaccion.descripcion || "";

          document.getElementById("precioRefaccion").value = refaccion.precio;

          document.getElementById("categoriaRefaccion").value =
            refaccion.id_categoria;

          document.getElementById("proveedorRefaccion").value =
            refaccion.id_proveedor;

          campoStock.hidden = true;
          stockMinimo.disabled = true;
        } else {
          titulo.textContent = "Nueva refacción";

          campoStock.hidden = false;
          stockMinimo.disabled = false;
          stockMinimo.value = 5;
        }

        modalRefaccion.showModal();
      } catch (error) {
        estadoRefacciones.textContent = error.message;
      }
    }

    // Registrar o actualizar refacción
    formularioRefaccion.addEventListener("submit", async (evento) => {
      evento.preventDefault();

      const id = document.getElementById("idRefaccion").value;

      const mensaje = document.getElementById("mensajeFormularioRefaccion");

      const botonGuardar = formularioRefaccion.querySelector(
        'button[type="submit"]',
      );

      const datos = {
        nombre: document.getElementById("nombreRefaccion").value.trim(),
        descripcion: document
          .getElementById("descripcionRefaccion")
          .value.trim(),
        precio: Number(document.getElementById("precioRefaccion").value),
        id_categoria: Number(
          document.getElementById("categoriaRefaccion").value,
        ),
        id_proveedor: Number(
          document.getElementById("proveedorRefaccion").value,
        ),
      };

      if (!id) {
        datos.stock_minimo = Number(
          document.getElementById("stockMinimoRefaccion").value,
        );
      }

      const url = id
        ? `${apiRefacciones}/refacciones/${id}`
        : `${apiRefacciones}/refacciones`;

      const metodo = id ? "PUT" : "POST";

      botonGuardar.disabled = true;
      mensaje.textContent = "Guardando refacción...";

      try {
        const respuesta = await fetch(url, {
          method: metodo,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(resultado.mensaje);
        }

        modalRefaccion.close();

        await cargarRefacciones();

        if (catalogoCompleto) {
          estadoRefacciones.textContent = resultado.mensaje;
        }
      } catch (error) {
        mensaje.textContent =
          error.message + ". Verifica los registros antes de reintentar.";

        await cargarRefacciones();
      } finally {
        botonGuardar.disabled = !catalogoCompleto;
      }
    });

    // Eventos de los botones
    nuevaRefaccion.addEventListener("click", () => {
      abrirModalRefaccion();
    });

    document
      .getElementById("cerrarModalRefaccion")
      .addEventListener("click", () => {
        modalRefaccion.close();
      });

    document
      .getElementById("cancelarRefaccion")
      .addEventListener("click", () => {
        modalRefaccion.close();
      });

    // Buscador
    buscarRefaccion.addEventListener("input", mostrarRefacciones);

    // Carga inicial
    cargarRefacciones();
  }

  // ==========================================
  // MÓDULO DE CATEGORÃAS
  // ==========================================

  if (document.getElementById("tablaCategorias")) {
    const tablaCategorias = document.getElementById("tablaCategorias");
    const buscarCategoria = document.getElementById("buscarCategoria");
    const btnNuevaCategoria = document.getElementById("btnNuevaCategoria");
    const modalCategoria = document.getElementById("modalCategoria");
    const formCategoria = document.getElementById("formCategoria");
    const avisoCategorias = document.getElementById("avisoCategorias");
    const btnGuardarCategoria = document.getElementById("btnGuardarCategoria");

    const apiCategorias = "/api";

    let categorias = [];
    let nodosConectados = 0;
    let guardandoCategoria = false;

    const sucursales = [
      { id: 1, nombre: "Villahermosa" },
      { id: 2, nombre: "Teapa" },
      { id: 3, nombre: "Tacotalpa" },
    ].filter((n) => nodosPermitidos.includes(n.id));

    // Consultar información de la API
    async function consultarCategoriasAPI(url) {
      const respuesta = await fetch(url);

      if (!respuesta.ok) {
        throw new Error("Error al consultar la información");
      }

      return await respuesta.json();
    }

    // Cargar categorías y refacciones de los tres nodos
    async function cargarCategorias() {
      btnNuevaCategoria.disabled = true;
      nodosConectados = 0;
      categorias = [];
      mostrarCategorias();

      const resultados = await Promise.allSettled(
        sucursales.map(async (sucursal) => {
          const [datosCategorias, datosRefacciones] = await Promise.all([
            consultarCategoriasAPI(
              `${apiCategorias}/categorias/${sucursal.id}`,
            ),
            consultarCategoriasAPI(
              `${apiCategorias}/refacciones/${sucursal.id}`,
            ),
          ]);

          return {
            categorias: datosCategorias,
            refacciones: datosRefacciones,
          };
        }),
      );

      const categoriasUnicas = new Map();
      const refaccionesUnicas = new Map();
      const nodosDesconectados = [];

      resultados.forEach((resultado, indice) => {
        if (resultado.status === "fulfilled") {
          nodosConectados++;

          resultado.value.categorias.forEach((categoria) => {
            if (!categoriasUnicas.has(categoria.id_categoria)) {
              categoriasUnicas.set(categoria.id_categoria, categoria);
            }
          });

          resultado.value.refacciones.forEach((refaccion) => {
            if (!refaccionesUnicas.has(refaccion.id_refaccion)) {
              refaccionesUnicas.set(refaccion.id_refaccion, refaccion);
            }
          });
        } else {
          nodosDesconectados.push(sucursales[indice].nombre);
        }
      });

      // Contar refacciones asociadas a cada categoría
      categorias = Array.from(categoriasUnicas.values()).map((categoria) => {
        const cantidad = Array.from(refaccionesUnicas.values()).filter(
          (refaccion) =>
            Number(refaccion.id_categoria) === Number(categoria.id_categoria),
        ).length;

        return {
          ...categoria,
          cantidad_refacciones: cantidad,
        };
      });

      categorias.sort((a, b) => a.id_categoria - b.id_categoria);

      // Mostrar advertencia si algún nodo no responde
      if (nodosDesconectados.length > 0) {
        avisoCategorias.hidden = false;

        avisoCategorias.textContent =
          "Consulta incompleta en: " +
          nodosDesconectados.join(", ") +
          ". El registro y la edición están deshabilitados.";
      } else {
        avisoCategorias.hidden = true;
        avisoCategorias.textContent = "";
      }

      btnNuevaCategoria.disabled = nodosConectados !== 3;

      actualizarResumenCategorias();
      mostrarCategorias();
    }

    // Actualizar tarjetas de resumen
    function actualizarResumenCategorias() {
      document.getElementById("totalCategorias").textContent =
        categorias.length;

      document.getElementById("categoriasConRefacciones").textContent =
        categorias.filter(
          (categoria) => categoria.cantidad_refacciones > 0,
        ).length;

      document.getElementById("categoriasSinRefacciones").textContent =
        categorias.filter(
          (categoria) => categoria.cantidad_refacciones === 0,
        ).length;

      document.getElementById("nodosCategorias").textContent = nodosConectados;
    }

    // Mostrar categorías en la tabla
    function mostrarCategorias() {
      const busqueda = buscarCategoria.value.trim().toLowerCase();

      const categoriasFiltradas = categorias.filter((categoria) => {
        return (
          String(categoria.id_categoria).includes(busqueda) ||
          categoria.nombre.toLowerCase().includes(busqueda) ||
          (categoria.descripcion || "").toLowerCase().includes(busqueda)
        );
      });

      tablaCategorias.innerHTML = "";

      categoriasFiltradas.forEach((categoria) => {
        const fila = document.createElement("tr");

        const valores = [
          categoria.id_categoria,
          categoria.nombre,
          categoria.descripcion || "Sin descripción",
          categoria.cantidad_refacciones,
        ];

        valores.forEach((valor) => {
          const celda = document.createElement("td");
          celda.textContent = valor;
          fila.appendChild(celda);
        });

        const celdaAcciones = document.createElement("td");
        const btnEditar = document.createElement("button");

        btnEditar.type = "button";
        btnEditar.className = "btn-editar-categoria";
        btnEditar.innerHTML = '<i class="bi bi-pencil-square"></i> Editar';
        btnEditar.disabled = nodosConectados !== 3;

        btnEditar.addEventListener("click", () => {
          abrirModalCategoria(categoria);
        });

        celdaAcciones.appendChild(btnEditar);
        if (nodosConectados === 3) agregarBotonEliminar(celdaAcciones, `/api/categorias/${categoria.id_categoria}`, categoria.nombre, () => location.reload());
        fila.appendChild(celdaAcciones);

        tablaCategorias.appendChild(fila);
      });

      document.getElementById("totalRegistrosCategorias").textContent =
        `Mostrando ${categoriasFiltradas.length} de ${categorias.length} categorías`;
    }

    // Abrir modal para registrar o editar
    function abrirModalCategoria(categoria = null) {
      if (nodosConectados !== 3) {
        return;
      }

      formCategoria.reset();

      document.getElementById("idCategoria").value = categoria
        ? categoria.id_categoria
        : "";

      document.getElementById("tituloModalCategoria").textContent = categoria
        ? "Editar categoría"
        : "Nueva categoría";

      document.getElementById("descripcionModalCategoria").textContent =
        categoria
          ? "Modifique los datos de la categoría."
          : "Complete los datos de la categoría.";

      document.getElementById("nombreCategoria").value = categoria
        ? categoria.nombre
        : "";

      document.getElementById("descripcionCategoria").value = categoria
        ? categoria.descripcion || ""
        : "";

      btnGuardarCategoria.textContent = categoria
        ? "Actualizar categoría"
        : "Guardar categoría";

      modalCategoria.showModal();
    }

    // Registrar o actualizar categoría
    formCategoria.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (nodosConectados !== 3 || guardandoCategoria) {
        return;
      }

      const id = document.getElementById("idCategoria").value;

      const datos = {
        nombre: document.getElementById("nombreCategoria").value.trim(),
        descripcion: document
          .getElementById("descripcionCategoria")
          .value.trim(),
      };

      if (!datos.nombre) {
        alert("Ingrese el nombre de la categoría");
        return;
      }

      const url = id
        ? `${apiCategorias}/categorias/${id}`
        : `${apiCategorias}/categorias`;

      const metodo = id ? "PUT" : "POST";

      guardandoCategoria = true;
      btnGuardarCategoria.disabled = true;

      try {
        const respuesta = await fetch(url, {
          method: metodo,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          if (respuesta.status === 503) {
            modalCategoria.close();
          }

          throw new Error(resultado.mensaje || "Error al guardar");
        }

        modalCategoria.close();

        alert(resultado.mensaje);

        await cargarCategorias();
      } catch (error) {
        alert(error.message);
        await cargarCategorias();
      } finally {
        guardandoCategoria = false;
        btnGuardarCategoria.disabled = false;
      }
    });

    // Eventos
    buscarCategoria.addEventListener("input", mostrarCategorias);

    btnNuevaCategoria.addEventListener("click", () => {
      abrirModalCategoria();
    });

    document
      .getElementById("btnCancelarCategoria")
      .addEventListener("click", () => {
        if (!guardandoCategoria) {
          modalCategoria.close();
        }
      });

    modalCategoria.addEventListener("cancel", (event) => {
      if (guardandoCategoria) {
        event.preventDefault();
      }
    });

    // Cargar información al iniciar la página
    cargarCategorias();
  }

  // ==================================================
  // DASHBOARD PRINCIPAL
  // ==================================================

  if (document.getElementById("dashboardClientes")) {
    const API_DASHBOARD = "/api";
    let graficaVentasDashboard = null;
    let graficaCategoriasDashboard = null;

    const filtroDashboard = document.getElementById("sucursal");
    const avisoDashboard = document.getElementById("avisoDashboard");

    const sucursalesDashboard = [
      { id: 1, nombre: "Villahermosa" },
      { id: 2, nombre: "Teapa" },
      { id: 3, nombre: "Tacotalpa" },
    ].filter((n) => nodosPermitidos.includes(n.id));

    async function consultarDashboard(recurso, sucursal) {
      const respuesta = await fetch(`${API_DASHBOARD}/${recurso}/${sucursal}`);

      if (!respuesta.ok) {
        throw new Error(`Error al consultar ${recurso}`);
      }

      return respuesta.json();
    }

    async function cargarNodosDashboard() {
      const contenedor = document.getElementById("dashboardNodos");
      if (!esAdministrador) {
        try {
          const r = await fetch("/api/conexion");
          if (!r.ok) throw new Error("Conexion");
          const d = await r.json();
          contenedor.textContent =
            usuarioActual.sucursal +
            ": " +
            (d[usuarioActual.sucursal] || "Sin respuesta");
        } catch {
          contenedor.textContent = "No se pudo consultar tu nodo.";
        }
        return;
      }

      try {
        const respuesta = await fetch(`${API_DASHBOARD}/monitoreo`);

        if (!respuesta.ok) {
          throw new Error("Error al consultar los nodos");
        }

        const datos = await respuesta.json();

        contenedor.innerHTML = "";

        datos.nodos.forEach((nodo) => {
          const conectado = nodo.estado === "Conectado";

          const fila = document.createElement("div");
          fila.className = "nodo-dashboard";

          fila.innerHTML = `
        <div class="informacion-nodo-dashboard">
          <div class="icono-nodo-dashboard">
            <i class="bi bi-database"></i>
          </div>

          <div>
            <strong>${nodo.sucursal}</strong>
            <p>${nodo.nodo} | Puerto ${nodo.puerto}</p>
          </div>
        </div>

        <div class="respuesta-nodo-dashboard">
          ${
            conectado && nodo.tiempo_respuesta != null
              ? `${nodo.tiempo_respuesta} ms`
              : "Sin respuesta"
          }
        </div>

        <span class="estado-nodo-dashboard ${
          conectado ? "nodo-conectado" : "nodo-desconectado"
        }">
          <i class="bi ${
            conectado ? "bi-check-circle-fill" : "bi-x-circle-fill"
          }"></i>
          ${nodo.estado}
        </span>
      `;

          contenedor.appendChild(fila);
        });
      } catch (error) {
        contenedor.textContent = "No se pudo consultar el estado de los nodos.";

        console.error(error);
      }
    }

    // GRÃFICAS DEL DASHBOARD

    function cargarGraficasDashboard(
      sucursales,
      ventas,
      refacciones,
      categorias,
      errores,
    ) {
      if (typeof Chart === "undefined") {
        console.error("No se pudo cargar Chart.js");
        return;
      }

      // Eliminar las gráficas anteriores
      if (graficaVentasDashboard) {
        graficaVentasDashboard.destroy();
      }

      if (graficaCategoriasDashboard) {
        graficaCategoriasDashboard.destroy();
      }

      // Ventas por sucursal
      const nombresSucursales = sucursales.map((sucursal) => sucursal.nombre);

      const cantidadVentas = sucursales.map((sucursal) => {
        if (
          ventas === null ||
          errores.includes(`ventas - ${sucursal.nombre}`)
        ) {
          return null;
        }

        return ventas.filter(
          (venta) => Number(venta.id_sucursal) === sucursal.id,
        ).length;
      });

      graficaVentasDashboard = new Chart(
        document.getElementById("graficaVentasDashboard"),
        {
          type: "bar",
          data: {
            labels: nombresSucursales,
            datasets: [
              {
                label: "Ventas realizadas",
                data: cantidadVentas,
                backgroundColor: ["#2563eb", "#0d9488", "#8b5cf6"],
                borderRadius: 6,
                maxBarThickness: 70,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                display: false,
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                ticks: {
                  precision: 0,
                },
              },
            },
          },
        },
      );

      // Refacciones por categoría
      const listaCategorias = categorias ? Array.from(categorias.values()) : [];

      const listaRefacciones = refacciones
        ? Array.from(refacciones.values())
        : [];

      const nombresCategorias = listaCategorias.map(
        (categoria) => categoria.nombre,
      );

      const cantidadRefacciones = listaCategorias.map((categoria) =>
        refacciones === null
          ? null
          : listaRefacciones.filter(
              (refaccion) =>
                Number(refaccion.id_categoria) ===
                Number(categoria.id_categoria),
            ).length,
      );

      graficaCategoriasDashboard = new Chart(
        document.getElementById("graficaCategoriasDashboard"),
        {
          type: "doughnut",
          data: {
            labels: nombresCategorias,
            datasets: [
              {
                label: "Refacciones",
                data: cantidadRefacciones,
                backgroundColor: [
                  "#2563eb",
                  "#0d9488",
                  "#f59e0b",
                  "#8b5cf6",
                  "#64748b",
                  "#ef4444",
                  "#06b6d4",
                ],
                borderWidth: 2,
                borderColor: "#ffffff",
                hoverOffset: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
              legend: {
                position: "bottom",
                labels: {
                  padding: 15,
                  usePointStyle: true,
                },
              },
            },
          },
        },
      );
    }

    // CATÃLOGO DE REFACCIONES - DASHBOARD

    function cargarCatalogoDashboard(refacciones) {
      const tabla = document.getElementById("tablaDashboardRefacciones");

      const total = document.getElementById("totalDashboardRefacciones");

      tabla.innerHTML = "";

      if (refacciones === null) {
        total.textContent = "No se pudo consultar el catálogo de refacciones.";
        return;
      }

      const listaRefacciones = Array.from(refacciones.values()).sort(
        (a, b) => a.id_refaccion - b.id_refaccion,
      );

      const formatoPrecio = new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
      });

      listaRefacciones.forEach((refaccion) => {
        const fila = document.createElement("tr");

        const valores = [
          refaccion.id_refaccion,
          refaccion.nombre,
          refaccion.categoria,
          refaccion.proveedor,
          formatoPrecio.format(Number(refaccion.precio)),
        ];

        valores.forEach((valor) => {
          const celda = document.createElement("td");
          celda.textContent = valor ?? "—";
          fila.appendChild(celda);
        });

        tabla.appendChild(fila);
      });

      total.textContent = `Mostrando ${listaRefacciones.length} refacciones`;
    }

    async function cargarDashboard() {
      cargarNodosDashboard();
      const seleccion = filtroDashboard.value;

      const sucursalesSeleccionadas =
        seleccion === "todos"
          ? sucursalesDashboard
          : sucursalesDashboard.filter(
              (sucursal) => sucursal.id === Number(seleccion),
            );

      const recursos = [
        "clientes",
        "vehiculos",
        "refacciones",
        "categorias",
        "ventas",
        "pedidos",
        "inventarios",
      ];

      const datos = {};
      const errores = [];

      avisoDashboard.hidden = true;

      await Promise.all(
        recursos.map(async (recurso) => {
          const resultados = await Promise.allSettled(
            sucursalesSeleccionadas.map((sucursal) =>
              consultarDashboard(recurso, sucursal.id),
            ),
          );

          datos[recurso] = [];

          resultados.forEach((resultado, indice) => {
            if (resultado.status === "fulfilled") {
              datos[recurso].push(...resultado.value);
            } else {
              errores.push(
                `${recurso} - ${sucursalesSeleccionadas[indice].nombre}`,
              );
            }
          });

          if (resultados.every((r) => r.status === "rejected")) {
            datos[recurso] = null;
          }
        }),
      );

      // Evitar duplicados de refacciones
      const refaccionesUnicas = datos.refacciones
        ? new Map(
            datos.refacciones.map((refaccion) => [
              refaccion.id_refaccion,
              refaccion,
            ]),
          )
        : null;

      // Evitar duplicados de categorías
      const categoriasUnicas = datos.categorias
        ? new Map(
            datos.categorias.map((categoria) => [
              categoria.id_categoria,
              categoria,
            ]),
          )
        : null;

      // Pedidos pendientes
      const pedidosPendientes = datos.pedidos?.filter(
        (pedido) => pedido.estado === "PENDIENTE",
      );

      // Productos con stock bajo
      const stockBajo = datos.inventarios?.filter(
        (inventario) =>
          Number(inventario.existencia) < Number(inventario.stock_minimo),
      );

      // Actualizar tarjetas
      document.getElementById("dashboardClientes").textContent =
        datos.clientes?.length ?? "—";

      document.getElementById("dashboardVehiculos").textContent =
        datos.vehiculos?.length ?? "—";

      document.getElementById("dashboardRefacciones").textContent =
        refaccionesUnicas?.size ?? "—";

      document.getElementById("dashboardCategorias").textContent =
        categoriasUnicas?.size ?? "—";

      document.getElementById("dashboardVentas").textContent =
        datos.ventas?.length ?? "—";

      document.getElementById("dashboardPedidos").textContent =
        pedidosPendientes?.length ?? "—";

      document.getElementById("dashboardStockBajo").textContent =
        stockBajo?.length ?? "—";

      document.getElementById("dashboardSucursales").textContent =
        sucursalesSeleccionadas.length;

      // Actualizar gráficas
      cargarGraficasDashboard(
        sucursalesSeleccionadas,
        datos.ventas,
        refaccionesUnicas,
        categoriasUnicas,
        errores,
      );

      // Actualizar catálogo de refacciones
      cargarCatalogoDashboard(refaccionesUnicas);

      // Advertencia cuando existen consultas incompletas
      if (errores.length > 0) {
        avisoDashboard.hidden = false;

        avisoDashboard.textContent =
          "Consulta parcial. Algunos datos no están disponibles: " +
          errores.join(", ");
      }
    }

    // Actualizar al seleccionar una sucursal
    filtroDashboard.addEventListener("change", cargarDashboard);

    // Botón actualizar
    document
      .getElementById("actualizarDashboard")
      .addEventListener("click", cargarDashboard);

    // Cargar información al iniciar
    cargarDashboard();
  }
})().catch((error) => {
  console.error(error);
  alert("No se pudo iniciar la aplicación. Recarga la página.");
});
