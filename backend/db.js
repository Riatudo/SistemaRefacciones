require("dotenv").config();
const { Pool } = require("pg");

// Configuración general
const configuracion = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionTimeoutMillis: 3000,
  idleTimeoutMillis: 30000,
};

// Nodo 1: Villahermosa
const nodo1 = new Pool({
  ...configuracion,
  port: Number(process.env.DB1_PORT),
  database: process.env.DB1_NAME,
});

// Nodo 2: Teapa
const nodo2 = new Pool({
  ...configuracion,
  port: Number(process.env.DB2_PORT),
  database: process.env.DB2_NAME,
});

// Nodo 3: Tacotalpa
const nodo3 = new Pool({
  ...configuracion,
  port: Number(process.env.DB3_PORT),
  database: process.env.DB3_NAME,
});

// Manejo de errores de conexión
nodo1.on("error", (error) => {
  console.error("[Nodo 1 - Villahermosa]", error.message);
});

nodo2.on("error", (error) => {
  console.error("[Nodo 2 - Teapa]", error.message);
});

nodo3.on("error", (error) => {
  console.error("[Nodo 3 - Tacotalpa]", error.message);
});

module.exports = { nodo1, nodo2, nodo3 };
