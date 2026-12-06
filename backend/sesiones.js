const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { nodo1 } = require("./db");

// Validar la clave secreta
const claveSecreta = process.env.SESSION_SECRET;

if (!claveSecreta || claveSecreta.length < 32) {
  throw new Error("SESSION_SECRET no configurada correctamente");
}

// Almacenamiento de sesiones en PostgreSQL
const almacenSesiones = new PgSession({
  pool: nodo1,
  schemaName: "auth_refacciones",
  tableName: "sesiones",
  createTableIfMissing: false,
  pruneSessionInterval: 60,
});

// Configuracion del middleware de sesiones
const middlewareSesion = session({
  store: almacenSesiones,
  name: "refacciones.sid",
  secret: claveSecreta,
  resave: false,
  saveUninitialized: false,
  rolling: false,

  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
  },
});

module.exports = middlewareSesion;
