function denegar(res) {
  return res.status(403).json({
    mensaje: "No tienes permiso para realizar esta operacion"
  });
}

function soloAdministrador(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({ mensaje: "Debes iniciar sesion" });
  }

  if (req.usuario.rol !== "ADMINISTRADOR") {
    return res.status(403).json({
      mensaje: "Acceso exclusivo para administradores"
    });
  }

  next();
}

function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ mensaje: "Debes iniciar sesion" });
    }

    if (!roles.includes(req.usuario.rol)) {
      return denegar(res);
    }

    next();
  };
}

function verificarSucursal(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({ mensaje: "Debes iniciar sesion" });
  }

  const sucursal = req.params.sucursal;
  const rol = req.usuario.rol;

  if (!["1", "2", "3"].includes(sucursal)) {
    return res.status(400).json({ mensaje: "Sucursal no valida" });
  }

  if (rol === "ADMINISTRADOR") return next();

  if (["AUDITOR", "CONSULTA"].includes(rol) &&
      !["GET", "HEAD"].includes(req.method)) {
    return denegar(res);
  }

  if (rol === "AUDITOR") return next();

  if (["OPERADOR", "GERENTE", "CONSULTA"].includes(rol) &&
      req.usuario.id_sucursal === Number(sucursal)) {
    return next();
  }

  return denegar(res);
}

function controlPerfiles(req, res, next) {
  const rol = req.usuario?.rol;

  if (!["ADMINISTRADOR", "OPERADOR", "GERENTE",
        "AUDITOR", "CONSULTA"].includes(rol)) {
    return denegar(res);
  }

  if (["AUDITOR", "CONSULTA"].includes(rol) &&
      !["GET", "HEAD"].includes(req.method)) {
    return denegar(res);
  }

  next();
}

module.exports = {
  soloAdministrador,
  verificarSucursal,
  permitirRoles,
  controlPerfiles
};