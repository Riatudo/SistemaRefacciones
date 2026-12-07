(() => {
const f=document.getElementById("formUsuarios"), msg=document.getElementById("mensajeUsuarios"); let edit=null;
const field=n=>f.elements.namedItem(n);
async function api(url,method="GET",body){const r=await fetch(url,{method, ...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});if(r.status===401){location.replace("/");throw Error("Sesion terminada");}const d=await r.json();if(!r.ok)throw Error(d.mensaje||"Error de solicitud");return d;}
function fila(t,values){const tr=t.insertRow();for(const v of values)tr.insertCell().textContent=v??"—";return tr;}
function boton(td,label,fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;td.append(b);}
function rol(){field("sucursal").disabled=["1","4"].includes(field("rol").value);}
function limpiar(){edit=null;f.reset();field("usuario").disabled=false;field("password").disabled=false;field("password").required=true;rol();}
async function cargar(){const usuarios=await api("/api/usuarios");const t=document.getElementById("listaUsuarios");t.replaceChildren();for(const u of usuarios){const tr=fila(t,[u.id_usuario,u.nombre_completo,u.usuario,u.rol,u.sucursal,u.activo?"Activo":"Inactivo"]);const td=tr.insertCell();boton(td,"Editar",()=>{edit=u.id_usuario;field("nombre").value=u.nombre_completo;field("usuario").value=u.usuario;field("usuario").disabled=true;field("password").value="";field("password").disabled=true;field("password").required=false;field("rol").value=u.id_rol;field("sucursal").value=u.id_sucursal||1;field("activo").value=String(u.activo);rol();f.scrollIntoView();});boton(td,"Restablecer contraseña",()=>{const p=document.createElement("input");p.type="password";p.placeholder="Nueva contraseña";p.autocomplete="new-password";const box=document.createElement("dialog");const title=document.createElement("p");title.textContent="Restablecer contraseña de "+u.usuario;box.append(title,p);boton(box,"Guardar",async()=>{try{await api(`/api/usuarios/${u.id_usuario}/password`,"PATCH",{password:p.value});p.value="";box.close();box.remove();msg.textContent="Contraseña actualizada";await accesos();}catch(e){msg.textContent=e.message;alert(e.message);}});boton(box,"Cancelar",()=>{p.value="";box.close();box.remove();});document.body.append(box);box.showModal();});}}
async function accesos(){const a=await api("/api/usuarios/accesos");const t=document.getElementById("listaAccesos");t.replaceChildren();for(const x of a)fila(t,[new Date(x.fecha).toLocaleString(),x.usuario,x.evento,x.detalle]);}
f.onsubmit=async e=>{e.preventDefault();const b={nombre_completo:field("nombre").value,id_rol:Number(field("rol").value),id_sucursal:["1","4"].includes(field("rol").value)?null:Number(field("sucursal").value),activo:field("activo").value==="true"};if(!edit){b.usuario=field("usuario").value;b.password=field("password").value;}try{await api(edit?`/api/usuarios/${edit}`:"/api/usuarios",edit?"PUT":"POST",b);limpiar();msg.textContent="Cuenta guardada";await cargar();await accesos();}catch(e){msg.textContent=e.message;}};field("rol").onchange=rol;document.getElementById("cancelarUsuario").onclick=limpiar;document.getElementById("actualizarAccesos").onclick=()=>accesos().catch(e=>msg.textContent=e.message);limpiar();Promise.all([cargar(),accesos()]).catch(e=>msg.textContent=e.message);
})();
function mejorarTablaUsuarios() {
    const filas = [...document.querySelectorAll("#listaUsuarios tr")];
    let activos = 0;

    for (const tr of filas) {
        const td = tr.cells[5];
        const activo = td.textContent.trim() === "Activo";

        if (activo) activos++;

        const etiqueta = document.createElement("span");
        etiqueta.className = "usuario-etiqueta " +
            (activo ? "etiqueta-verde" : "etiqueta-roja");
        etiqueta.textContent = activo ? "Activo" : "Inactivo";
        td.replaceChildren(etiqueta);

        for (const b of tr.querySelectorAll("button")) {
            if (b.querySelector("i")) continue;
            const i = document.createElement("i");
            i.className = b.textContent === "Editar"
                ? "bi bi-pencil-square" : "bi bi-key";
            b.prepend(i);
        }
    }

    document.getElementById("totalUsuarios").textContent = filas.length;
    document.getElementById("usuariosActivos").textContent = activos;
    document.getElementById("usuariosInactivos").textContent = filas.length - activos;
}

function mejorarTablaAccesos() {
    for (const tr of document.querySelectorAll("#listaAccesos tr")) {
        const td = tr.cells[2];
        const evento = td.textContent.trim();
        const etiqueta = document.createElement("span");
        etiqueta.className = "usuario-etiqueta";

        if (evento === "LOGIN_OK") etiqueta.classList.add("etiqueta-verde");
        if (evento === "LOGIN_FALLIDO") etiqueta.classList.add("etiqueta-roja");
        if (evento === "LOGOUT") etiqueta.classList.add("etiqueta-gris");

        etiqueta.textContent = evento;
        td.replaceChildren(etiqueta);
    }
}

for (const [id,fn] of [
    ["listaUsuarios",mejorarTablaUsuarios],
    ["listaAccesos",mejorarTablaAccesos]
]) {
    const tabla = document.getElementById(id);
    const observer = new MutationObserver(() => {
        observer.disconnect();
        try {
            fn();
        } finally {
            observer.observe(tabla,{childList:true});
        }
    });
    observer.observe(tabla,{childList:true});
    fn();
}