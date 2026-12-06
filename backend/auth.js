const express = require("express");
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const { nodo1 } = require("./db");
const { verificarAutenticacion } = require("./middlewareAuth");

const router = express.Router();
const { registrarAcceso } = require("./accesos");
const registrarSeguro = async (...args) => { try { await registrarAcceso(...args); } catch(e) { console.error("Error registro acceso:",e.code||e.name); } };

// Hash auxiliar para evitar diferencias de tiempo
// cuando el usuario no existe.
const hashAuxiliar = bcrypt.hashSync(
  require("node:crypto").randomBytes(32).toString("hex"),
  12,
);

// Limitar intentos de inicio de sesion
const limitarLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    mensaje: "Demasiados intentos. Intenta nuevamente en 15 minutos.",
  },
});

// Inicio de sesion
router.post("/login", limitarLogin, async (req, res) => {
  const { usuario, password } = req.body || {};

  // Validar los datos recibidos
  if (
    typeof usuario !== "string" ||
    typeof password !== "string" ||
    usuario.trim() === "" ||
    usuario.trim().length > 50 ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      mensaje: "Usuario o contrasena no validos",
    });
  }

  try {
    // Buscar usuario en el nodo 1
    const resultado = await nodo1.query(
      `
      SELECT
        u.id_usuario,
        u.nombre_completo,
        u.usuario,
        u.password_hash,
        u.id_rol,
        r.nombre AS rol,
        u.id_sucursal,
        s.nombre AS sucursal,
        u.activo
      FROM auth_refacciones.usuarios u
      INNER JOIN auth_refacciones.roles r
        ON u.id_rol = r.id_rol
      LEFT JOIN public.sucursales s
        ON u.id_sucursal = s.id_sucursal
      WHERE u.usuario = $1
      `,
      [usuario.trim().toLowerCase()],
    );

    const cuenta = resultado.rows[0];

    // Verificar contrasena mediante bcrypt
    const passwordCorrecto = await bcrypt.compare(
      password,
      cuenta ? cuenta.password_hash : hashAuxiliar,
    );

    // Validar credenciales y estado de la cuenta
    if (!cuenta || !passwordCorrecto || !cuenta.activo) {
      await registrarSeguro(usuario.trim().toLowerCase(), "LOGIN_FALLIDO");
      return res.status(401).json({
        mensaje: "Usuario o contrasena incorrectos",
      });
    }

    // Regenerar el identificador de sesion
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) return reject(error);
        resolve();
      });
    });

    // Guardar el identificador del usuario autenticado
    req.session.id_usuario = cuenta.id_usuario;

    // Guardar la sesion en PostgreSQL
    await new Promise((resolve, reject) => {
      req.session.save((error) => {
        if (error) return reject(error);
        resolve();
      });
    });

    await registrarSeguro(cuenta.usuario, "LOGIN_OK");
    // Evitar almacenar la respuesta en cache
    res.set("Cache-Control", "no-store");

    // Respuesta temporal para verificar credenciales.
    // La sesion se implementara en la siguiente etapa.
    return res.status(200).json({
      mensaje: "Credenciales verificadas correctamente",
      usuario: {
        id_usuario: cuenta.id_usuario,
        nombre_completo: cuenta.nombre_completo,
        usuario: cuenta.usuario,
        id_rol: cuenta.id_rol,
        rol: cuenta.rol,
        id_sucursal: cuenta.id_sucursal,
        sucursal: cuenta.sucursal,
      },
    });
  } catch (error) {
    console.error("Error de autenticacion:", error.code || error.name);

    return res.status(500).json({
      mensaje: "Error interno de autenticacion",
    });
  }
});

// CONSULTAR USUARIO AUTENTICADO
router.get("/me", verificarAutenticacion, (req, res) => {
  return res.status(200).json({
    mensaje: "Sesion activa",
    usuario: req.usuario,
  });
});

router.post("/logout", verificarAutenticacion, (req, res) => {
  req.session.destroy(async (error) => {
    if (error)
      return res.status(500).json({ mensaje: "No se pudo cerrar la sesion" });
    await registrarSeguro(req.usuario.usuario, "LOGOUT");
    res.clearCookie("refacciones.sid", {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    res.set("Cache-Control", "no-store");
    return res.json({ mensaje: "Sesion cerrada" });
  });
});
module.exports = router;
