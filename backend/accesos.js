const { nodo1 } = require("./db");
async function registrarAcceso(usuario, evento, detalle = null, db = nodo1) {
 await db.query("INSERT INTO auth_refacciones.accesos(usuario,evento,detalle) VALUES ($1,$2,$3)", [String(usuario).slice(0,50),evento,detalle]);
}
module.exports = { registrarAcceso };
