const form = document.getElementById("login"),
  clave = document.getElementById("password"),
  mensaje = document.getElementById("mensaje"),
  entrar = document.getElementById("entrar");
document.getElementById("mostrar").onclick = (e) => {
  clave.type = clave.type === "password" ? "text" : "password";
  e.target.textContent = clave.type === "password" ? "Mostrar" : "Ocultar";
};
fetch("/api/auth/me", { cache: "no-store" })
  .then((r) => {
    if (r.ok) location.replace("/dashboard.html");
  })
  .catch(() => {});
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  entrar.disabled = true;
  entrar.textContent = "Ingresando…";
  mensaje.textContent = "";
  try {
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usuario: document.getElementById("usuario").value,
        password: clave.value,
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      mensaje.textContent = d.mensaje || "No se pudo iniciar sesión";
      return;
    }
    location.replace("/dashboard.html");
  } catch {
    mensaje.textContent = "No se pudo conectar con el servidor.";
  } finally {
    entrar.disabled = false;
    entrar.textContent = "Iniciar sesión";
  }
});
