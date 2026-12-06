const { nodo1 } = require("./db");

async function verificarAutenticacion(req, res, next) {
  res.set("Cache-Control", "no-store");

  // Verificar que exista una sesion autenticada
  if (!req.session || !req.session.id_usuario) {
    return res.status(401).json({
      mensaje: "Debes iniciar sesion",
    });
  }

  try {
    // Consultar los datos actuales del usuario
    const resultado = await nodo1.query(
      `
      SELECT
        u.id_usuario,
        u.nombre_completo,
        u.usuario,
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
      WHERE u.id_usuario = $1
      `,
      [req.session.id_usuario],
    );

    const usuario = resultado.rows[0];

    // Verificar que el usuario exista y este activo
    if (!usuario || !usuario.activo) {
      await new Promise((resolve, reject) => {
        req.session.destroy((error) => {
          if (error) return reject(error);
          resolve();
        });
      });

      res.clearCookie("refacciones.sid", {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });

      return res.status(401).json({
        mensaje: "Sesion no valida",
      });
    }

    // Guardar los datos del usuario en la solicitud
    req.usuario = usuario;

    // Continuar con la siguiente funcion
    next();
  } catch (error) {
    console.error(
      "Error al verificar autenticacion:",
      error.code || error.name,
    );

    return res.status(500).json({
      mensaje: "Error al verificar la sesion",
    });
  }
}

module.exports = {
  verificarAutenticacion,
};
