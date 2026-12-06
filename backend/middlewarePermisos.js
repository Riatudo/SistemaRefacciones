// ==========================================
// MIDDLEWARE DE AUTORIZACION
// ==========================================

// Verificar que el usuario sea administrador
function soloAdministrador(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({
      mensaje: "Debes iniciar sesion",
    });
  }

  if (req.usuario.rol !== "ADMINISTRADOR") {
    return res.status(403).json({
      mensaje: "Acceso exclusivo para administradores",
    });
  }

  next();
}

// Verificar el acceso a una sucursal
function verificarSucursal(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({
      mensaje: "Debes iniciar sesion",
    });
  }

  const sucursal = req.params.sucursal;

  // Validar que la sucursal solicitada exista
  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({
      mensaje: "Sucursal no valida",
    });
  }

  // El administrador puede acceder a cualquier sucursal
  if (req.usuario.rol === "ADMINISTRADOR") {
    return next();
  }

  // El empleado solo puede acceder a su sucursal
  if (
    req.usuario.rol === "EMPLEADO" &&
    req.usuario.id_sucursal === Number(sucursal)
  ) {
    return next();
  }

  // Denegar el acceso
  return res.status(403).json({
    mensaje: "No tienes permiso para acceder a esta sucursal",
  });
}

// Exportar los middlewares
module.exports = {
  soloAdministrador,
  verificarSucursal,
};
