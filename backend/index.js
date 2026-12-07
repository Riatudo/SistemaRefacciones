const express = require("express");
const path = require("node:path");
const { nodo1, nodo2, nodo3 } = require("./db");
const authRoutes = require("./auth");
const middlewareSesion = require("./sesiones");
const { verificarAutenticacion } = require("./middlewareAuth");

const {
  soloAdministrador,
  verificarSucursal,
} = require("./middlewarePermisos");

const app = express();

// Solo mismo origen para solicitudes de navegador que modifican datos.
app.use((req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("Origin");
    if (req.get("Sec-Fetch-Site") === "cross-site" ||
        (origin && origin !== `${req.protocol}://${req.get("host")}`)) {
      return res.status(403).json({ mensaje: "Origen no autorizado" });
    }
    if (req.path.startsWith("/api/") && !req.is("application/json")) {
      return res.status(415).json({ mensaje: "Se requiere JSON" });
    }
  }
  next();
});
app.use(express.json());
app.use(middlewareSesion);
app.use("/api/auth", authRoutes);

app.use("/api", verificarAutenticacion);
const { permitirRoles, controlPerfiles } = require("./middlewarePermisos");
app.use("/api", controlPerfiles);

// Prueba de conexión según el rol y la sucursal
app.use("/api/consultas", require("./consultas"));
app.use("/api/integracion", require("./integracion"));
app.use("/api/administracion", require("./administracion"));

app.get("/api/conexion", async (req, res) => {
  try {
    const { rol, id_sucursal } = req.usuario;

    // El administrador puede consultar los tres nodos
    if (rol === "ADMINISTRADOR") {
      await nodo1.query("SELECT 1");
      await nodo2.query("SELECT 1");
      await nodo3.query("SELECT 1");

      return res.json({
        mensaje: "Conexion exitosa",
        Villahermosa: "Conectado",
        Teapa: "Conectado",
        Tacotalpa: "Conectado",
      });
    }

    // El empleado solo puede consultar su nodo asignado
    const nodos = {
      1: { conexion: nodo1, nombre: "Villahermosa" },
      2: { conexion: nodo2, nombre: "Teapa" },
      3: { conexion: nodo3, nombre: "Tacotalpa" },
    };

    if (rol !== "EMPLEADO" || ![1, 2, 3].includes(id_sucursal)) {
      return res.status(403).json({
        mensaje: "Acceso no autorizado",
      });
    }

    const nodo = nodos[id_sucursal];

    await nodo.conexion.query("SELECT 1");

    return res.json({
      mensaje: "Conexion exitosa",
      [nodo.nombre]: "Conectado",
    });
  } catch (error) {
    console.error(error.message);

    return res.status(500).json({
      mensaje: "Error de conexion",
    });
  }
});

// Consultar clientes por sucursal

// ==========================================
// ELIMINACION DE REGISTROS LOCALES
// ==========================================

app.delete("/api/clientes/:sucursal/:id",
  soloAdministrador,
  verificarSucursal,
  async (req, res) => {
    const { sucursal, id } = req.params;
    const nodos = { 1: nodo1, 2: nodo2, 3: nodo3 };
    const idCliente = Number(id);

    if (!Number.isSafeInteger(idCliente) ||
        idCliente <= 0 || idCliente > 2147483647) {
      return res.status(400).json({
        mensaje: "ID de cliente no valido"
      });
    }

    try {
      const resultado = await nodos[sucursal].query(
        "DELETE FROM public.clientes WHERE id_cliente = $1 RETURNING id_cliente",
        [idCliente]
      );

      if (resultado.rowCount === 0) {
        return res.status(404).json({
          mensaje: "Cliente no encontrado"
        });
      }

      return res.json({
        mensaje: "Cliente eliminado correctamente",
        id_cliente: idCliente
      });

    } catch (error) {
      console.error(error.message);

      if (error.code === "23503") {
        return res.status(409).json({
          mensaje: "No se puede eliminar: el cliente tiene vehiculos o ventas asociados"
        });
      }

      return res.status(500).json({
        mensaje: "Error al eliminar cliente"
      });
    }
  }
);

app.delete("/api/vehiculos/:sucursal/:id",
  soloAdministrador,
  verificarSucursal,
  async (req, res) => {
    const { sucursal, id } = req.params;
    const nodos = { 1: nodo1, 2: nodo2, 3: nodo3 };
    const idVehiculo = Number(id);

    if (!Number.isSafeInteger(idVehiculo) ||
        idVehiculo <= 0 || idVehiculo > 2147483647) {
      return res.status(400).json({
        mensaje: "ID de vehiculo no valido"
      });
    }

    try {
      const resultado = await nodos[sucursal].query(
        "DELETE FROM public.vehiculos WHERE id_vehiculo = $1 RETURNING id_vehiculo",
        [idVehiculo]
      );

      if (resultado.rowCount === 0) {
        return res.status(404).json({
          mensaje: "Vehiculo no encontrado"
        });
      }

      return res.json({
        mensaje: "Vehiculo eliminado correctamente",
        id_vehiculo: idVehiculo
      });

    } catch (error) {
      console.error(error.message);

      if (error.code === "23503") {
        return res.status(409).json({
          mensaje: "No se puede eliminar: el vehiculo tiene ventas asociadas"
        });
      }

      return res.status(500).json({
        mensaje: "Error al eliminar vehiculo"
      });
    }
  }
);

app.get("/api/clientes/:sucursal", verificarSucursal, async (req, res) => {
  const sucursal = req.params.sucursal;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  const nodo = nodos[sucursal];

  if (!nodo || !["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no valida",
    });
  }

  try {
    const resultado = await nodo.query(`
            SELECT id_cliente, nombre, apellido, correo, telefono
            FROM public.clientes
            ORDER BY id_cliente
        `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar clientes",
    });
  }
});

// Verificar permisos de clientes según el usuario
app.get("/api/permisos/clientes", async (req, res) => {
  try {
    const { rol, id_sucursal } = req.usuario;

    const nodos = {
      1: nodo1,
      2: nodo2,
      3: nodo3,
    };

    let nodo;

    if (rol === "ADMINISTRADOR") {
      nodo = nodo1;
    } else if (rol === "EMPLEADO" && [1, 2, 3].includes(id_sucursal)) {
      nodo = nodos[id_sucursal];
    } else {
      return res.status(403).json({
        mensaje: "Acceso no autorizado",
      });
    }

    const resultado = await nodo.query(`
      SELECT
        has_table_privilege('public.clientes', 'SELECT') AS consultar,
        has_table_privilege('public.clientes', 'INSERT') AS registrar,
        has_table_privilege('public.clientes', 'UPDATE') AS actualizar
    `);

    return res.json({
      ...resultado.rows[0],
      eliminar: false,
    });
  } catch (error) {
    console.error(error.message);

    return res.status(500).json({
      mensaje: "Error al consultar permisos",
    });
  }
});

// Registrar cliente por sucursal
app.post("/api/clientes/:sucursal", verificarSucursal, async (req, res) => {
  const sucursal = req.params.sucursal;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no valida",
    });
  }

  const nodo = nodos[sucursal];

  const { nombre, apellido, correo, telefono } = req.body;

  if (!nombre?.trim() || !apellido?.trim()) {
    return res.status(400).json({
      mensaje: "El nombre y apellido son obligatorios",
    });
  }

  try {
    const resultado = await nodo.query(
      `
            INSERT INTO public.clientes
                (nombre, apellido, correo, telefono)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `,
      [
        nombre.trim(),
        apellido.trim(),
        correo?.trim() || null,
        telefono?.trim() || null,
      ],
    );

    res.status(201).json({
      mensaje: "Cliente registrado correctamente",
      cliente: resultado.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "El registro contiene un dato duplicado",
      });
    }

    res.status(500).json({
      mensaje: "Error al registrar cliente",
    });
  }
});

// Actualizar cliente por sucursal
app.put("/api/clientes/:sucursal/:id", verificarSucursal, async (req, res) => {
  const { sucursal, id } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no valida",
    });
  }

  const nodo = nodos[sucursal];

  const { nombre, apellido, correo, telefono } = req.body;

  if (!nombre?.trim() || !apellido?.trim()) {
    return res.status(400).json({
      mensaje: "El nombre y apellido son obligatorios",
    });
  }

  try {
    const resultado = await nodo.query(
      `
            UPDATE public.clientes
            SET nombre = $1,
                apellido = $2,
                correo = $3,
                telefono = $4
            WHERE id_cliente = $5
            RETURNING *
        `,
      [
        nombre.trim(),
        apellido.trim(),
        correo?.trim() || null,
        telefono?.trim() || null,
        id,
      ],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        mensaje: "Cliente no encontrado",
      });
    }

    res.json({
      mensaje: "Cliente actualizado correctamente",
      cliente: resultado.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "El registro contiene un dato duplicado",
      });
    }

    res.status(500).json({
      mensaje: "Error al actualizar cliente",
    });
  }
});

// Consultar vehículos por sucursal

app.get("/api/vehiculos/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
            SELECT
                v.id_vehiculo,
                v.marca,
                v.modelo,
                v.anio,
                v.placa,
                c.id_cliente,
                c.nombre,
                c.apellido
            FROM public.vehiculos v
            INNER JOIN public.clientes c
                ON v.id_cliente = c.id_cliente
            ORDER BY v.id_vehiculo
        `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar vehículos",
    });
  }
});

// Registrar vehículo por sucursal

app.post("/api/vehiculos/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  const { marca, modelo, anio, placa, id_cliente } = req.body;

  if (
    typeof marca !== "string" ||
    typeof modelo !== "string" ||
    !marca.trim() ||
    !modelo.trim() ||
    !Number.isInteger(Number(id_cliente)) ||
    Number(id_cliente) <= 0
  ) {
    return res.status(400).json({
      mensaje: "La marca, el modelo y el cliente son obligatorios",
    });
  }

  if (
    anio != null &&
    anio !== "" &&
    (!Number.isInteger(Number(anio)) ||
      Number(anio) < 1900 ||
      Number(anio) > 2100)
  ) {
    return res.status(400).json({
      mensaje: "El año debe estar entre 1900 y 2100",
    });
  }

  if (
    marca.trim().length > 50 ||
    modelo.trim().length > 60 ||
    (placa != null && (typeof placa !== "string" || placa.trim().length > 15))
  ) {
    return res.status(400).json({
      mensaje: "Los datos exceden la longitud permitida",
    });
  }

  try {
    const resultado = await nodo.query(
      `
      INSERT INTO public.vehiculos
        (marca, modelo, anio, placa, id_cliente)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `,
      [
        marca.trim(),
        modelo.trim(),
        anio == null || anio === "" ? null : Number(anio),
        placa?.trim() || null,
        Number(id_cliente),
      ],
    );

    res.status(201).json({
      mensaje: "Vehículo registrado correctamente",
      vehiculo: resultado.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "Existe un registro con un dato duplicado",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        mensaje: "El cliente no pertenece a esta sucursal",
      });
    }

    res.status(500).json({
      mensaje: "Error al registrar vehículo",
    });
  }
});

// Actualizar vehículo por sucursal

app.put("/api/vehiculos/:sucursal/:id", verificarSucursal, async (req, res) => {
  const { sucursal, id } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  const { marca, modelo, anio, placa, id_cliente } = req.body;

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      mensaje: "ID de vehículo no válido",
    });
  }

  if (
    typeof marca !== "string" ||
    typeof modelo !== "string" ||
    !marca.trim() ||
    !modelo.trim() ||
    !Number.isInteger(Number(id_cliente)) ||
    Number(id_cliente) <= 0
  ) {
    return res.status(400).json({
      mensaje: "La marca, el modelo y el cliente son obligatorios",
    });
  }

  if (
    anio != null &&
    anio !== "" &&
    (!Number.isInteger(Number(anio)) ||
      Number(anio) < 1900 ||
      Number(anio) > 2100)
  ) {
    return res.status(400).json({
      mensaje: "El año debe estar entre 1900 y 2100",
    });
  }

  if (
    marca.trim().length > 50 ||
    modelo.trim().length > 60 ||
    (placa != null && (typeof placa !== "string" || placa.trim().length > 15))
  ) {
    return res.status(400).json({
      mensaje: "Los datos exceden la longitud permitida",
    });
  }

  try {
    const resultado = await nodo.query(
      `UPDATE public.vehiculos
       SET marca = $1,
           modelo = $2,
           anio = $3,
           placa = $4,
           id_cliente = $5
       WHERE id_vehiculo = $6
       RETURNING *`,
      [
        marca.trim(),
        modelo.trim(),
        anio == null || anio === "" ? null : Number(anio),
        placa?.trim() || null,
        Number(id_cliente),
        Number(id),
      ],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        mensaje: "Vehículo no encontrado",
      });
    }

    res.json({
      mensaje: "Vehículo actualizado correctamente",
      vehiculo: resultado.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "Existe un registro con un dato duplicado",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        mensaje: "El cliente no pertenece a esta sucursal",
      });
    }

    res.status(500).json({
      mensaje: "Error al actualizar vehículo",
    });
  }
});

// Consultar refacciones por sucursal

// Consultar categorías por sucursal
app.get("/api/categorias/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
      SELECT
        id_categoria,
        nombre,
        descripcion
      FROM public.categorias
      ORDER BY id_categoria;
    `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar categorías",
    });
  }
});

// Registrar categorías en los tres nodos
app.post("/api/categorias", soloAdministrador, async (req, res) => {
  const { nombre, descripcion } = req.body;

  if (
    typeof nombre !== "string" ||
    nombre.trim() === "" ||
    nombre.trim().length > 80 ||
    (descripcion != null && typeof descripcion !== "string")
  ) {
    return res.status(400).json({
      mensaje: "Datos de la categoría no válidos",
    });
  }

  const conexiones = [];
  const nodosConfirmados = [];
  let confirmacionIniciada = false;

  try {
    // Obtener conexiones de los tres nodos
    conexiones.push(await nodo1.connect());
    conexiones.push(await nodo2.connect());
    conexiones.push(await nodo3.connect());

    // Iniciar transacciones
    for (const conexion of conexiones) {
      await conexion.query("BEGIN");
    }

    // Registrar categoría en el nodo 1
    const resultado = await conexiones[0].query(
      `INSERT INTO public.categorias
        (nombre, descripcion)
       VALUES ($1, $2)
       RETURNING *`,
      [nombre.trim(), descripcion?.trim() || null],
    );

    const categoria = resultado.rows[0];

    // Registrar la misma categoría en los nodos 2 y 3
    for (let i = 1; i < conexiones.length; i++) {
      await conexiones[i].query(
        `INSERT INTO public.categorias
          (id_categoria, nombre, descripcion)
         VALUES ($1, $2, $3)`,
        [categoria.id_categoria, categoria.nombre, categoria.descripcion],
      );
    }

    // Confirmar las transacciones
    confirmacionIniciada = true;

    for (let i = 0; i < conexiones.length; i++) {
      await conexiones[i].query("COMMIT");
      nodosConfirmados.push(i + 1);
    }

    res.status(201).json({
      mensaje: "Categoría registrada correctamente en los tres nodos",
      categoria,
    });
  } catch (error) {
    // Revertir las transacciones pendientes
    await Promise.allSettled(
      conexiones.map((conexion) => conexion.query("ROLLBACK")),
    );

    console.error("Error al registrar categoría:", error.message);

    if (confirmacionIniciada) {
      return res.status(503).json({
        mensaje: "Registro posiblemente parcial. Verificar los nodos",
        nodos_confirmados: nodosConfirmados,
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "El nombre o identificador de la categoría ya existe",
      });
    }

    res.status(500).json({
      mensaje: "Error al registrar la categoría",
    });
  } finally {
    conexiones.forEach((conexion) => conexion.release());
  }
});

// Editar categorías en los tres nodos
app.put("/api/categorias/:id", soloAdministrador, async (req, res) => {
  const id = Number(req.params.id);
  const { nombre, descripcion } = req.body;

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    typeof nombre !== "string" ||
    nombre.trim() === "" ||
    nombre.trim().length > 80 ||
    (descripcion != null && typeof descripcion !== "string")
  ) {
    return res.status(400).json({
      mensaje: "Datos de la categoría no válidos",
    });
  }

  const conexiones = [];
  const nodosConfirmados = [];
  let confirmacionIniciada = false;

  try {
    // Obtener conexiones de los tres nodos
    conexiones.push(await nodo1.connect());
    conexiones.push(await nodo2.connect());
    conexiones.push(await nodo3.connect());

    // Iniciar transacciones
    for (const conexion of conexiones) {
      await conexion.query("BEGIN");
    }

    // Verificar que la categoría exista en los tres nodos
    const verificaciones = [];

    for (const conexion of conexiones) {
      const resultado = await conexion.query(
        `SELECT id_categoria
         FROM public.categorias
         WHERE id_categoria = $1
         FOR UPDATE`,
        [id],
      );

      verificaciones.push(resultado.rowCount > 0);
    }

    if (!verificaciones.every(Boolean)) {
      for (const conexion of conexiones) {
        await conexion.query("ROLLBACK");
      }

      if (!verificaciones.some(Boolean)) {
        return res.status(404).json({
          mensaje: "La categoría no existe",
        });
      }

      return res.status(409).json({
        mensaje: "La categoría no existe en todos los nodos",
      });
    }

    // Actualizar la categoría en los tres nodos
    let categoria;

    for (const conexion of conexiones) {
      const resultado = await conexion.query(
        `UPDATE public.categorias
         SET nombre = $1,
             descripcion = $2
         WHERE id_categoria = $3
         RETURNING *`,
        [nombre.trim(), descripcion?.trim() || null, id],
      );

      categoria = resultado.rows[0];
    }

    // Confirmar las transacciones
    confirmacionIniciada = true;

    for (let i = 0; i < conexiones.length; i++) {
      await conexiones[i].query("COMMIT");
      nodosConfirmados.push(i + 1);
    }

    res.json({
      mensaje: "Categoría actualizada correctamente en los tres nodos",
      categoria,
    });
  } catch (error) {
    await Promise.allSettled(
      conexiones.map((conexion) => conexion.query("ROLLBACK")),
    );

    console.error("Error al editar categoría:", error.message);

    if (confirmacionIniciada) {
      return res.status(503).json({
        mensaje: "Actualización posiblemente parcial. Verificar los nodos",
        nodos_confirmados: nodosConfirmados,
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        mensaje: "Ya existe una categoría con ese nombre",
      });
    }

    res.status(500).json({
      mensaje: "Error al actualizar la categoría",
    });
  } finally {
    conexiones.forEach((conexion) => conexion.release());
  }
});

// ELIMINACION DE CATALOGOS REPLICADOS
const catalogosEliminables = [
  ["categorias", "id_categoria"],
  ["proveedores", "id_proveedor"],
  ["refacciones", "id_refaccion"]
];

for (const [tabla, campo] of catalogosEliminables) {
  app.delete(`/api/${tabla}/:id`, soloAdministrador, async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      return res.status(400).json({
        mensaje: "Identificador no valido"
      });
    }

    const conexiones = [];
    const confirmados = [];
    let confirmacionIniciada = false;

    try {
      for (const nodo of [nodo1, nodo2, nodo3]) {
        conexiones.push(await nodo.connect());
      }

      for (const conexion of conexiones) {
        await conexion.query("BEGIN");
        await conexion.query("SET LOCAL lock_timeout = '5s'");
      }

      for (const conexion of conexiones) {
        const registro = await conexion.query(
          `SELECT ${campo} FROM public.${tabla}
           WHERE ${campo} = $1 FOR UPDATE`,
          [id]
        );

        if (registro.rowCount !== 1) {
          const error = new Error("Registro inexistente en uno o mas nodos");
          error.http = 409;
          throw error;
        }

        if (tabla === "refacciones") {
          const inventario = await conexion.query(
            `SELECT existencia FROM public.inventarios
             WHERE id_refaccion = $1 FOR UPDATE`,
            [id]
          );

          if (inventario.rows.some(r => Number(r.existencia) > 0)) {
            const error = new Error("La refaccion tiene existencias");
            error.http = 409;
            throw error;
          }

          await conexion.query(
            `DELETE FROM public.inventarios
             WHERE id_refaccion = $1 AND existencia = 0`,
            [id]
          );
        }

        await conexion.query(
          `DELETE FROM public.${tabla} WHERE ${campo} = $1`,
          [id]
        );
      }

      confirmacionIniciada = true;

      for (let i = 0; i < conexiones.length; i++) {
        await conexiones[i].query("COMMIT");
        confirmados.push(i + 1);
      }

      res.json({
        mensaje: "Registro eliminado correctamente en los tres nodos",
        nodos: confirmados
      });

    } catch (error) {
      await Promise.allSettled(
        conexiones.map(c => c.query("ROLLBACK"))
      );

      if (confirmacionIniciada) {
        return res.status(503).json({
          mensaje: "Eliminacion posiblemente parcial. Verificar nodos",
          nodos_confirmados: confirmados
        });
      }

      if (error.code === "23503") {
        return res.status(409).json({
          mensaje: "No se puede eliminar: existen registros relacionados"
        });
      }

      if (error.http) {
        return res.status(error.http).json({
          mensaje: error.message
        });
      }

      console.error("Error DELETE catalogo:", error.message);

      res.status(503).json({
        mensaje: "Operacion cancelada. Verificar conexion y permisos"
      });

    } finally {
      conexiones.forEach(c => c.release());
    }
  });
}
app.get("/api/refacciones/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
            SELECT
                r.id_refaccion,
                r.nombre,
                r.descripcion,
                r.precio,
                c.id_categoria,
                c.nombre AS categoria,
                p.id_proveedor,
                p.nombre AS proveedor
            FROM public.refacciones r
            INNER JOIN public.categorias c
                ON r.id_categoria = c.id_categoria
            INNER JOIN public.proveedores p
                ON r.id_proveedor = p.id_proveedor
            ORDER BY r.id_refaccion
        `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar refacciones",
    });
  }
});

// Registrar refacciones en los tres nodos
app.post("/api/refacciones", soloAdministrador, async (req, res) => {
  const {
    nombre,
    descripcion,
    precio,
    id_categoria,
    id_proveedor,
    stock_minimo = 5,
  } = req.body;

  if (
    typeof nombre !== "string" ||
    nombre.trim() === "" ||
    nombre.trim().length > 120 ||
    precio == null ||
    precio === "" ||
    !Number.isFinite(Number(precio)) ||
    Number(precio) < 0 ||
    !Number.isInteger(Number(id_categoria)) ||
    Number(id_categoria) <= 0 ||
    !Number.isInteger(Number(id_proveedor)) ||
    Number(id_proveedor) <= 0 ||
    !Number.isInteger(Number(stock_minimo)) ||
    Number(stock_minimo) < 0
  ) {
    return res.status(400).json({
      mensaje: "Datos de la refacción no válidos",
    });
  }

  const conexiones = [];
  const nodosConfirmados = [];

  try {
    // Obtener conexiones de los tres nodos
    conexiones.push(await nodo1.connect());
    conexiones.push(await nodo2.connect());
    conexiones.push(await nodo3.connect());

    // Iniciar transacciones
    for (const conexion of conexiones) {
      await conexion.query("BEGIN");
    }

    // Registrar refacción en el nodo 1
    const resultado = await conexiones[0].query(
      `INSERT INTO public.refacciones
        (nombre, descripcion, precio, id_categoria, id_proveedor)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [nombre.trim(), descripcion || null, precio, id_categoria, id_proveedor],
    );

    const refaccion = resultado.rows[0];

    // Registrar la misma refacción en los nodos 2 y 3
    for (let i = 1; i < conexiones.length; i++) {
      await conexiones[i].query(
        `INSERT INTO public.refacciones
          (id_refaccion, nombre, descripcion, precio,
           id_categoria, id_proveedor)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          refaccion.id_refaccion,
          refaccion.nombre,
          refaccion.descripcion,
          refaccion.precio,
          refaccion.id_categoria,
          refaccion.id_proveedor,
        ],
      );
    }

    // Crear inventario en cada sucursal
    for (let i = 0; i < conexiones.length; i++) {
      await conexiones[i].query(
        `INSERT INTO public.inventarios
          (id_sucursal, id_refaccion, existencia, stock_minimo)
         VALUES ($1, $2, $3, $4)`,
        [i + 1, refaccion.id_refaccion, 0, stock_minimo],
      );
    }

    // Confirmar las transacciones
    for (let i = 0; i < conexiones.length; i++) {
      await conexiones[i].query("COMMIT");
      nodosConfirmados.push(i + 1);
    }

    res.status(201).json({
      mensaje: "Refacción registrada correctamente en los tres nodos",
      refaccion,
    });
  } catch (error) {
    // Revertir las transacciones pendientes
    await Promise.allSettled(
      conexiones.map((conexion) => conexion.query("ROLLBACK")),
    );

    console.error("Error al registrar refacción:", error.message);

    if (nodosConfirmados.length > 0) {
      return res.status(503).json({
        mensaje: "Registro parcial. Se requiere verificar los nodos",
        nodos_confirmados: nodosConfirmados,
      });
    }

    res.status(500).json({
      mensaje: "Error al registrar la refacción. Verificar los nodos",
    });
  } finally {
    conexiones.forEach((conexion) => conexion.release());
  }
});

// Actualizar refacciones en los tres nodos
app.put("/api/refacciones/:id", soloAdministrador, async (req, res) => {
  const { id } = req.params;

  const { nombre, descripcion, precio, id_categoria, id_proveedor } = req.body;

  // Validar los datos
  if (
    !Number.isInteger(Number(id)) ||
    Number(id) <= 0 ||
    typeof nombre !== "string" ||
    nombre.trim() === "" ||
    nombre.trim().length > 120 ||
    precio == null ||
    precio === "" ||
    !Number.isFinite(Number(precio)) ||
    Number(precio) < 0 ||
    !Number.isInteger(Number(id_categoria)) ||
    Number(id_categoria) <= 0 ||
    !Number.isInteger(Number(id_proveedor)) ||
    Number(id_proveedor) <= 0
  ) {
    return res.status(400).json({
      mensaje: "Datos de la refacción no válidos",
    });
  }

  const conexiones = [];
  const nodosConfirmados = [];

  try {
    // Obtener conexiones de los tres nodos
    conexiones.push(await nodo1.connect());
    conexiones.push(await nodo2.connect());
    conexiones.push(await nodo3.connect());

    // Iniciar transacciones
    for (const conexion of conexiones) {
      await conexion.query("BEGIN");
    }

    // Verificar que la refacción exista en los tres nodos
    const verificaciones = [];

    for (const conexion of conexiones) {
      const resultado = await conexion.query(
        `SELECT id_refaccion
         FROM public.refacciones
         WHERE id_refaccion = $1
         FOR UPDATE`,
        [id],
      );

      verificaciones.push(resultado.rowCount > 0);
    }

    if (!verificaciones.every(Boolean)) {
      for (const conexion of conexiones) {
        await conexion.query("ROLLBACK");
      }

      if (!verificaciones.some(Boolean)) {
        return res.status(404).json({
          mensaje: "Refacción no encontrada",
        });
      }

      return res.status(409).json({
        mensaje: "La refacción no existe en todos los nodos",
      });
    }

    // Actualizar la refacción
    const consulta = `
      UPDATE public.refacciones
      SET nombre = $1,
          descripcion = $2,
          precio = $3,
          id_categoria = $4,
          id_proveedor = $5
      WHERE id_refaccion = $6
      RETURNING *
    `;

    const valores = [
      nombre.trim(),
      descripcion || null,
      precio,
      id_categoria,
      id_proveedor,
      id,
    ];

    const resultados = [];

    for (const conexion of conexiones) {
      const resultado = await conexion.query(consulta, valores);

      resultados.push(resultado.rows[0]);
    }

    // Confirmar las transacciones
    for (let i = 0; i < conexiones.length; i++) {
      await conexiones[i].query("COMMIT");
      nodosConfirmados.push(i + 1);
    }

    res.json({
      mensaje: "Refacción actualizada correctamente en los tres nodos",
      refaccion: resultados[0],
    });
  } catch (error) {
    // Revertir las transacciones pendientes
    await Promise.allSettled(
      conexiones.map((conexion) => conexion.query("ROLLBACK")),
    );

    console.error("Error al actualizar refacción:", error.message);

    if (nodosConfirmados.length > 0) {
      return res.status(503).json({
        mensaje: "Actualización parcial. Verificar los nodos",
        nodos_confirmados: nodosConfirmados,
      });
    }

    res.status(500).json({
      mensaje: "Error al actualizar la refacción. Verificar los nodos",
    });
  } finally {
    conexiones.forEach((conexion) => conexion.release());
  }
});

// Consultar inventarios por sucursal
app.get("/api/inventarios/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
            SELECT
                i.id_inventario,
                i.id_sucursal,
                s.nombre AS sucursal,
                i.id_refaccion,
                r.nombre AS refaccion,
                i.existencia,
                i.stock_minimo
            FROM public.inventarios i
            INNER JOIN public.refacciones r
                ON i.id_refaccion = r.id_refaccion
            INNER JOIN public.sucursales s
                ON i.id_sucursal = s.id_sucursal
            ORDER BY i.id_inventario
        `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar inventarios",
    });
  }
});

// Actualizar existencia de inventario
app.patch(
  "/api/inventarios/:sucursal/:id",
  permitirRoles("ADMINISTRADOR", "GERENTE"),
  verificarSucursal,
  async (req, res) => {
    const { sucursal, id } = req.params;
    const { existencia } = req.body;

    const nodos = {
      1: nodo1,
      2: nodo2,
      3: nodo3,
    };

    if (!["1", "2", "3"].includes(sucursal)) {
      return res.status(400).json({
        mensaje: "Sucursal no válida",
      });
    }

    if (
      !Number.isInteger(Number(id)) ||
      Number(id) <= 0 ||
      Number(id) > 2147483647
    ) {
      return res.status(400).json({
        mensaje: "ID de inventario no válido",
      });
    }

    if (
      !Number.isInteger(existencia) ||
      existencia < 0 ||
      existencia > 2147483647
    ) {
      return res.status(400).json({
        mensaje: "La existencia debe ser un número entero no negativo",
      });
    }

    const nodo = nodos[sucursal];

    try {
      const resultado = await nodo.query(
        `UPDATE public.inventarios
       SET existencia = $1
       WHERE id_inventario = $2
       AND id_sucursal = $3
       RETURNING *`,
        [existencia, Number(id), Number(sucursal)],
      );

      if (resultado.rowCount === 0) {
        return res.status(404).json({
          mensaje: "Registro de inventario no encontrado",
        });
      }

      res.json({
        mensaje: "Existencia actualizada correctamente",
        inventario: resultado.rows[0],
      });
    } catch (error) {
      console.error(error.message);

      res.status(500).json({
        mensaje: "Error al actualizar la existencia",
      });
    }
  },
);

// ========================================
// MÓDULO DE VENTAS
// ========================================

// Consultar ventas por sucursal

app.get("/api/ventas/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
      SELECT
        v.id_venta,
        v.id_sucursal,
        s.nombre AS sucursal,
        c.id_cliente,
        c.nombre,
        c.apellido,
        ve.id_vehiculo,
        ve.marca,
        ve.modelo,
        ve.placa,
        v.fecha,
        v.total
      FROM public.ventas v
      INNER JOIN public.sucursales s
        ON v.id_sucursal = s.id_sucursal
      INNER JOIN public.clientes c
        ON v.id_cliente = c.id_cliente
      INNER JOIN public.vehiculos ve
        ON v.id_vehiculo = ve.id_vehiculo
      ORDER BY v.id_venta
    `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar las ventas",
    });
  }
});

// Consultar detalles de una venta

app.get(
  "/api/ventas/:sucursal/:id/detalles",
  verificarSucursal,
  async (req, res) => {
    const { sucursal, id } = req.params;

    const nodos = {
      1: nodo1,
      2: nodo2,
      3: nodo3,
    };

    if (!["1", "2", "3"].includes(sucursal)) {
      return res.status(400).json({
        mensaje: "Sucursal no válida",
      });
    }

    if (
      !Number.isInteger(Number(id)) ||
      Number(id) <= 0 ||
      Number(id) > 2147483647
    ) {
      return res.status(400).json({
        mensaje: "ID de venta no válido",
      });
    }

    const nodo = nodos[sucursal];

    try {
      const resultado = await nodo.query(
        `
  SELECT
    d.id_detalle,
    d.id_venta,
    d.id_refaccion,
    r.nombre AS refaccion,
    d.cantidad,
    d.precio_unitario,
    d.subtotal
  FROM public.detalle_venta d
  INNER JOIN public.refacciones r
    ON d.id_refaccion = r.id_refaccion
  INNER JOIN public.ventas v
    ON d.id_venta = v.id_venta
  WHERE d.id_venta = $1
    AND v.id_sucursal = $2
  ORDER BY d.id_detalle
`,
        [Number(id), Number(sucursal)],
      );

      res.json(resultado.rows);
    } catch (error) {
      console.error(error.message);

      res.status(500).json({
        mensaje: "Error al consultar los detalles de la venta",
      });
    }
  },
);

// Registrar una nueva venta por sucursal

app.post("/api/ventas/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;
  const { id_cliente, id_vehiculo, detalles } = req.body || {};

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  // Validar números enteros positivos

  const enteroValido = (valor) =>
    Number.isInteger(valor) && valor > 0 && valor <= 2147483647;

  // Validar los datos de la venta

  if (
    !enteroValido(id_cliente) ||
    !enteroValido(id_vehiculo) ||
    !Array.isArray(detalles) ||
    detalles.length === 0
  ) {
    return res.status(400).json({
      mensaje: "El cliente, vehículo y las refacciones son obligatorios",
    });
  }

  // Validar las refacciones y cantidades

  for (const detalle of detalles) {
    if (
      !detalle ||
      !enteroValido(detalle.id_refaccion) ||
      !enteroValido(detalle.cantidad)
    ) {
      return res.status(400).json({
        mensaje: "Refacción o cantidad no válida",
      });
    }
  }

  // Evitar refacciones duplicadas

  const idsRefacciones = detalles.map((detalle) => detalle.id_refaccion);

  if (new Set(idsRefacciones).size !== detalles.length) {
    return res.status(400).json({
      mensaje: "No se permiten refacciones duplicadas",
    });
  }

  let conexion;

  try {
    conexion = await nodo.connect();

    // Iniciar transacción

    await conexion.query("BEGIN");

    // Verificar que el vehículo pertenece al cliente

    const vehiculo = await conexion.query(
      `
      SELECT id_vehiculo
      FROM public.vehiculos
      WHERE id_vehiculo = $1
        AND id_cliente = $2
      FOR SHARE
      `,
      [id_vehiculo, id_cliente],
    );

    if (vehiculo.rowCount === 0) {
      await conexion.query("ROLLBACK");

      return res.status(400).json({
        mensaje: "El vehículo no pertenece al cliente seleccionado",
      });
    }

    let totalCentavos = 0n;
    const detallesVenta = [];

    // Ordenar refacciones para reducir conflictos concurrentes

    const detallesOrdenados = [...detalles].sort(
      (a, b) => a.id_refaccion - b.id_refaccion,
    );

    // Consultar precios y descontar existencias

    for (const detalle of detallesOrdenados) {
      const resultado = await conexion.query(
        `
        SELECT id_refaccion, nombre, precio
        FROM public.refacciones
        WHERE id_refaccion = $1
        `,
        [detalle.id_refaccion],
      );

      if (resultado.rowCount === 0) {
        await conexion.query("ROLLBACK");

        return res.status(404).json({
          mensaje: "Refacción no encontrada",
        });
      }

      const refaccion = resultado.rows[0];

      // Descontar únicamente si hay existencias suficientes

      const inventario = await conexion.query(
        `
        UPDATE public.inventarios
        SET existencia = existencia - $1
        WHERE id_refaccion = $2
          AND id_sucursal = $3
          AND existencia >= $1
        RETURNING existencia
        `,
        [detalle.cantidad, detalle.id_refaccion, Number(sucursal)],
      );

      if (inventario.rowCount === 0) {
        await conexion.query("ROLLBACK");

        return res.status(409).json({
          mensaje: `Existencias insuficientes de ${refaccion.nombre}`,
        });
      }

      // Calcular importes exactos en centavos

      const precioCentavos = BigInt(String(refaccion.precio).replace(".", ""));

      const subtotalCentavos = precioCentavos * BigInt(detalle.cantidad);

      totalCentavos += subtotalCentavos;

      detallesVenta.push({
        id_refaccion: detalle.id_refaccion,
        cantidad: detalle.cantidad,
        precio_unitario: refaccion.precio,
        subtotalCentavos,
      });
    }

    // Validar el importe máximo permitido por PostgreSQL

    if (totalCentavos > 999999999999n) {
      await conexion.query("ROLLBACK");

      return res.status(400).json({
        mensaje: "El total excede el importe permitido",
      });
    }

    // Convertir centavos a importe decimal

    const convertirImporte = (centavos) =>
      `${centavos / 100n}.${String(centavos % 100n).padStart(2, "0")}`;

    const total = convertirImporte(totalCentavos);

    // Registrar la venta

    const resultadoVenta = await conexion.query(
      `
      INSERT INTO public.ventas
        (id_sucursal, id_cliente, id_vehiculo, total)
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [Number(sucursal), id_cliente, id_vehiculo, total],
    );

    const venta = resultadoVenta.rows[0];

    // Registrar los detalles de la venta

    for (const detalle of detallesVenta) {
      await conexion.query(
        `
        INSERT INTO public.detalle_venta
          (
            id_venta,
            id_refaccion,
            cantidad,
            precio_unitario,
            subtotal
          )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [
          venta.id_venta,
          detalle.id_refaccion,
          detalle.cantidad,
          detalle.precio_unitario,
          convertirImporte(detalle.subtotalCentavos),
        ],
      );
    }

    // Confirmar todas las operaciones

    await conexion.query("COMMIT");

    res.status(201).json({
      mensaje: "Venta registrada correctamente",
      venta,
    });
  } catch (error) {
    if (conexion) {
      try {
        await conexion.query("ROLLBACK");
      } catch (errorRollback) {
        console.error(errorRollback.message);
      }
    }

    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al registrar la venta",
    });
  } finally {
    if (conexion) {
      conexion.release();
    }
  }
});

// ==========================================
// CONSULTAR PEDIDOS POR SUCURSAL
// ==========================================

app.get("/api/pedidos/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(`
      SELECT
        p.id_pedido,
        p.id_sucursal,
        s.nombre AS sucursal,
        p.id_proveedor,
        pr.nombre AS proveedor,
        p.id_refaccion,
        r.nombre AS refaccion,
        p.cantidad,
        p.fecha,
        p.estado
      FROM public.pedidos p
      INNER JOIN public.sucursales s
        ON p.id_sucursal = s.id_sucursal
      INNER JOIN public.proveedores pr
        ON p.id_proveedor = pr.id_proveedor
      INNER JOIN public.refacciones r
        ON p.id_refaccion = r.id_refaccion
      ORDER BY p.id_pedido
    `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al consultar los pedidos",
    });
  }
});

// ==========================================
// REGISTRAR NUEVO PEDIDO
// ==========================================

// Registrar nuevo pedido
app.post("/api/pedidos/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const { id_proveedor, id_refaccion, cantidad } = req.body;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  if (
    !Number.isInteger(Number(id_proveedor)) ||
    Number(id_proveedor) <= 0 ||
    !Number.isInteger(Number(id_refaccion)) ||
    Number(id_refaccion) <= 0 ||
    !Number.isInteger(Number(cantidad)) ||
    Number(cantidad) <= 0
  ) {
    return res.status(400).json({
      mensaje: "Los datos del pedido no son válidos",
    });
  }

  const nodo = nodos[sucursal];

  try {
    const resultado = await nodo.query(
      `
      INSERT INTO public.pedidos (
        id_sucursal,
        id_proveedor,
        id_refaccion,
        cantidad,
        estado
      )
      VALUES ($1, $2, $3, $4, 'PENDIENTE')
      RETURNING *
      `,
      [sucursal, id_proveedor, id_refaccion, cantidad],
    );

    res.status(201).json({
      mensaje: "Pedido registrado correctamente",
      pedido: resultado.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    if (error.code === "23503") {
      return res.status(400).json({
        mensaje: "El proveedor, la refacción o la sucursal no existe",
      });
    }

    res.status(500).json({
      mensaje: "Error al registrar el pedido",
    });
  }
});

// GET: Consultar proveedores por sucursal
app.get("/api/proveedores/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  const nodo = nodos[sucursal];

  if (!nodo) {
    return res.status(400).json({
      error: "Sucursal no válida",
    });
  }

  try {
    const resultado = await nodo.query(`
      SELECT
        id_proveedor,
        nombre,
        telefono,
        correo
      FROM public.proveedores
      ORDER BY nombre;
    `);

    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar proveedores:", error);

    res.status(500).json({
      error: "Error al consultar proveedores",
    });
  }
});

// POST: Registrar proveedor en los tres nodos
app.post("/api/proveedores", soloAdministrador, async (req, res) => {
  const { nombre, telefono, correo } = req.body;

  if (typeof nombre !== "string" || !nombre.trim()) {
    return res.status(400).json({
      error: "El nombre del proveedor es obligatorio",
    });
  }

  if (
    nombre.length > 120 ||
    (telefono != null &&
      (typeof telefono !== "string" || telefono.length > 20)) ||
    (correo != null && (typeof correo !== "string" || correo.length > 120))
  ) {
    return res.status(400).json({
      error: "Datos del proveedor no válidos",
    });
  }

  let proveedor;

  try {
    // Registrar proveedor en el nodo principal
    const resultado = await nodo1.query(
      `INSERT INTO public.proveedores
        (nombre, telefono, correo)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [nombre.trim(), telefono || null, correo || null],
    );

    proveedor = resultado.rows[0];

    // Replicar proveedor en los nodos secundarios
    const consulta = `
      INSERT INTO public.proveedores
        (id_proveedor, nombre, telefono, correo)
      VALUES ($1, $2, $3, $4);
    `;

    const valores = [
      proveedor.id_proveedor,
      proveedor.nombre,
      proveedor.telefono,
      proveedor.correo,
    ];

    // Replicar proveedor y actualizar secuencia
    const replicarProveedor = async (nodo) => {
      await nodo.query(consulta, valores);

      await nodo.query(`
    SELECT setval(
      'public.proveedores_id_proveedor_seq',
      (SELECT MAX(id_proveedor) FROM public.proveedores),
      true
    );
  `);
    };

    const resultados = await Promise.allSettled([
      replicarProveedor(nodo2),
      replicarProveedor(nodo3),
    ]);

    if (resultados.some((r) => r.status === "rejected")) {
      console.error("Error de sincronización:", resultados);

      return res.status(503).json({
        error: "Proveedor registrado, pero sincronización incompleta",
        proveedor,
      });
    }

    res.status(201).json({
      mensaje: "Proveedor registrado en los tres nodos",
      proveedor,
    });
  } catch (error) {
    console.error("Error al registrar proveedor:", error);

    res.status(500).json({
      error: "Error al registrar proveedor",
    });
  }
});

// PUT: Actualizar proveedor en los tres nodos
app.put("/api/proveedores/:id", soloAdministrador, async (req, res) => {
  const { id } = req.params;
  const { nombre, telefono, correo } = req.body;

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      error: "ID del proveedor no válido",
    });
  }

  if (typeof nombre !== "string" || !nombre.trim()) {
    return res.status(400).json({
      error: "El nombre del proveedor es obligatorio",
    });
  }

  if (
    nombre.length > 120 ||
    (telefono != null &&
      (typeof telefono !== "string" || telefono.length > 20)) ||
    (correo != null && (typeof correo !== "string" || correo.length > 120))
  ) {
    return res.status(400).json({
      error: "Datos del proveedor no válidos",
    });
  }

  try {
    const nodos = [nodo1, nodo2, nodo3];

    // Verificar que el proveedor exista en los tres nodos
    const verificaciones = await Promise.all(
      nodos.map((nodo) =>
        nodo.query(
          "SELECT id_proveedor FROM public.proveedores WHERE id_proveedor = $1",
          [id],
        ),
      ),
    );

    if (verificaciones.every((r) => r.rowCount === 0)) {
      return res.status(404).json({
        error: "Proveedor no encontrado",
      });
    }

    if (verificaciones.some((r) => r.rowCount === 0)) {
      return res.status(409).json({
        error: "El proveedor no existe en todos los nodos",
      });
    }

    // Actualizar proveedor
    const consulta = `
      UPDATE public.proveedores
      SET nombre = $1,
          telefono = $2,
          correo = $3
      WHERE id_proveedor = $4
      RETURNING *;
    `;

    const valores = [nombre.trim(), telefono || null, correo || null, id];

    const resultados = await Promise.allSettled(
      nodos.map((nodo) => nodo.query(consulta, valores)),
    );

    if (
      resultados.some((r) => r.status === "rejected" || r.value.rowCount !== 1)
    ) {
      console.error("Error de sincronización:", resultados);

      return res.status(503).json({
        error: "Actualización incompleta entre los nodos",
      });
    }

    res.json({
      mensaje: "Proveedor actualizado en los tres nodos",
      proveedor: resultados[0].value.rows[0],
    });
  } catch (error) {
    console.error("Error al actualizar proveedor:", error);

    res.status(500).json({
      error: "Error al actualizar proveedor",
    });
  }
});

// ==========================================
// ACTUALIZAR ESTADO DEL PEDIDO
// ==========================================

app.patch("/api/pedidos/:sucursal/:id", verificarSucursal, async (req, res) => {
  const { sucursal, id } = req.params;
  const { estado } = req.body;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no válida",
    });
  }

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      mensaje: "ID del pedido no válido",
    });
  }

  if (!["SOLICITADO", "RECIBIDO", "CANCELADO"].includes(estado)) {
    return res.status(400).json({
      mensaje: "Estado no válido",
    });
  }

  const nodo = nodos[sucursal];
  let conexion;

  try {
    conexion = await nodo.connect();

    // Iniciar transacción
    await conexion.query("BEGIN");

    // Consultar y bloquear el pedido
    const resultado = await conexion.query(
      `
      SELECT *
      FROM public.pedidos
      WHERE id_pedido = $1
        AND id_sucursal = $2
      FOR UPDATE
      `,
      [id, sucursal],
    );

    if (resultado.rows.length === 0) {
      await conexion.query("ROLLBACK");

      return res.status(404).json({
        mensaje: "Pedido no encontrado",
      });
    }

    const pedido = resultado.rows[0];

    // Validar los cambios de estado permitidos
    const transiciones = {
      PENDIENTE: ["SOLICITADO", "CANCELADO"],
      SOLICITADO: ["RECIBIDO", "CANCELADO"],
      RECIBIDO: [],
      CANCELADO: [],
    };

    if (!transiciones[pedido.estado]?.includes(estado)) {
      await conexion.query("ROLLBACK");

      return res.status(400).json({
        mensaje: "No se permite este cambio de estado",
      });
    }

    // Aumentar inventario si el pedido fue recibido
    if (estado === "RECIBIDO") {
      const inventario = await conexion.query(
        `
        UPDATE public.inventarios
        SET existencia = existencia + $1
        WHERE id_sucursal = $2
          AND id_refaccion = $3
        RETURNING *
        `,
        [pedido.cantidad, sucursal, pedido.id_refaccion],
      );

      if (inventario.rowCount === 0) {
        await conexion.query("ROLLBACK");

        return res.status(404).json({
          mensaje: "No existe un inventario para esta refacción",
        });
      }
    }

    // Actualizar estado del pedido
    const pedidoActualizado = await conexion.query(
      `
      UPDATE public.pedidos
      SET estado = $1
      WHERE id_pedido = $2
        AND id_sucursal = $3
      RETURNING *
      `,
      [estado, id, sucursal],
    );

    // Confirmar las operaciones
    await conexion.query("COMMIT");

    res.json({
      mensaje: "Estado del pedido actualizado correctamente",
      pedido: pedidoActualizado.rows[0],
    });
  } catch (error) {
    if (conexion) {
      await conexion.query("ROLLBACK");
    }

    console.error(error.message);

    res.status(500).json({
      mensaje: "Error al actualizar el pedido",
    });
  } finally {
    if (conexion) {
      conexion.release();
    }
  }
});

// ==========================================
// SUCURSALES
// ==========================================

app.get("/api/sucursales/:sucursal", verificarSucursal, async (req, res) => {
  const { sucursal } = req.params;

  const nodos = {
    1: nodo1,
    2: nodo2,
    3: nodo3,
  };

  const nodo = nodos[sucursal];

  if (!nodo) {
    return res.status(400).json({
      error: "Sucursal no válida",
    });
  }

  try {
    const resultado = await nodo.query(
      `
    SELECT id_sucursal, nombre, direccion, telefono
    FROM public.sucursales
    WHERE ($1::integer IS NULL OR id_sucursal = $1)
    ORDER BY id_sucursal;
    `,
      [req.usuario.rol === "ADMINISTRADOR" ? null : req.usuario.id_sucursal],
    );

    res.json(resultado.rows);
  } catch (error) {
    console.error("Error al consultar sucursales:", error);

    res.status(500).json({
      error: "Error al consultar sucursales",
    });
  }
});

// ==========================================
// BASES DE DATOS
// ==========================================

app.get(
  "/api/bases-datos/:sucursal",
  permitirRoles("ADMINISTRADOR", "AUDITOR"),
  verificarSucursal,
  async (req, res) => {
    const { sucursal } = req.params;

    const nodos = {
      1: nodo1,
      2: nodo2,
      3: nodo3,
    };

    if (!["1", "2", "3"].includes(sucursal)) {
      return res.status(400).json({
        error: "Sucursal no válida",
      });
    }

    const nodo = nodos[sucursal];

    try {
      const resultado = await nodo.query(`
      SELECT
        current_database() AS base_datos,
        current_setting('server_version') AS version,
        pg_database_size(current_database()) AS tamano_bytes,
        pg_size_pretty(
          pg_database_size(current_database())
        ) AS tamano,
        (
          SELECT COUNT(*)
          FROM pg_tables
          WHERE schemaname = 'public'
        ) AS tablas,
        (
          SELECT COUNT(*)
          FROM pg_stat_activity
          WHERE datname = current_database()
          AND state = 'active'
        ) AS conexiones_activas;
    `);

      res.json(resultado.rows[0]);
    } catch (error) {
      console.error("Error al consultar base de datos:", error);

      res.status(500).json({
        error: "Error al consultar la base de datos",
      });
    }
  },
);

// Monitoreo de los nodos
app.get("/api/configuracion/nodos", verificarAutenticacion, (req, res) => {
  const nodos = [
    { id: 1, puerto: Number(process.env.DB1_PORT) },
    { id: 2, puerto: Number(process.env.DB2_PORT) },
    { id: 3, puerto: Number(process.env.DB3_PORT) }
  ];

  res.json(nodos.filter(n =>
    req.usuario.rol === "ADMINISTRADOR" ||
    n.id === req.usuario.id_sucursal
  ));
});
app.get("/api/monitoreo", permitirRoles("ADMINISTRADOR", "AUDITOR"), async (req, res) => {
  const nodos = [
    {
      id: 1,
      sucursal: "Villahermosa",
      puerto: Number(process.env.DB1_PORT),
      conexion: nodo1,
    },
    {
      id: 2,
      sucursal: "Teapa",
      puerto: Number(process.env.DB2_PORT),
      conexion: nodo2,
    },
    {
      id: 3,
      sucursal: "Tacotalpa",
      puerto: Number(process.env.DB3_PORT),
      conexion: nodo3,
    },
  ];

  const resultados = await Promise.all(
    nodos.map(async (nodo) => {
      const inicio = performance.now();

      try {
        await nodo.conexion.query("SELECT 1");

        return {
          id: nodo.id,
          sucursal: nodo.sucursal,
          nodo: `Nodo ${nodo.id}`,
          puerto: nodo.puerto,
          estado: "Conectado",
          tiempo_respuesta: Number((performance.now() - inicio).toFixed(2)),
        };
      } catch (error) {
        return {
          id: nodo.id,
          sucursal: nodo.sucursal,
          nodo: `Nodo ${nodo.id}`,
          puerto: nodo.puerto,
          estado: "Desconectado",
          tiempo_respuesta: null,
        };
      }
    }),
  );

  const conectados = resultados.filter(
    (nodo) => nodo.estado === "Conectado",
  ).length;

  res.json({
    total_nodos: nodos.length,
    nodos_conectados: conectados,
    nodos_desconectados: nodos.length - conectados,
    disponibilidad: Number(((conectados / nodos.length) * 100).toFixed(2)),
    ultima_consulta: new Date().toISOString(),
    nodos: resultados,
  });
});

// ==========================================
// AUDITORÍA
// ==========================================

app.get(
  "/api/auditoria/:sucursal",
  permitirRoles("ADMINISTRADOR", "AUDITOR"),
  verificarSucursal,
  async (req, res) => {
    const { sucursal } = req.params;

    const nodos = {
      1: nodo1,
      2: nodo2,
      3: nodo3,
    };

    if (!["1", "2", "3"].includes(sucursal)) {
      return res.status(400).json({
        error: "Sucursal no válida",
      });
    }

    const nodo = nodos[sucursal];

    try {
      const resultado = await nodo.query(`
      SELECT
        id_evento,
        fecha_hora,
        usuario_bd,
        tabla_afectada,
        operacion,
        id_registro,
        datos_anteriores,
        datos_nuevos
      FROM auditoria_refacciones.eventos
      ORDER BY fecha_hora DESC, id_evento DESC;
    `);

      res.json(resultado.rows);
    } catch (error) {
      console.error("Error al consultar auditoría:", error);

      res.status(500).json({
        error: "Error al consultar los registros de auditoría",
      });
    }
  },
);

app.use("/api/usuarios", require("./usuarios"));

// Frontend: solo se publican archivos de la carpeta frontend.
const frontend = path.join(__dirname, "..", "frontend");
app.use("/api", (req, res) => res.status(404).json({ mensaje: "Ruta no encontrada" }));
app.use((req, res, next) => {
  if (!/^\/(?:dashboard\.html|pages(?:\/|$))/i.test(req.path)) return next();
  if (!req.session?.id_usuario) return res.redirect("/");
  verificarAutenticacion(req, res, () => {
    if (/\/(?:bases-datos|monitoreo|auditoria|usuarios)\.html$/i.test(req.path) && req.usuario.rol !== "ADMINISTRADOR") {
      return res.redirect("/dashboard.html");
    }
    next();
  });
});
app.use((req,res,next)=> /^\/frontend(?:\/|$)/i.test(req.path) ? res.sendStatus(404) : next());
app.use(express.static(frontend, { index: "index.html", dotfiles: "deny", redirect: false }));

// Iniciar servidor
const PORT = process.env.PORT || 3000;

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
});
