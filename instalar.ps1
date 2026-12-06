param(
    [switch]$Prueba
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Verificar($mensaje) {
    if ($LASTEXITCODE -ne 0) {
        throw $mensaje
    }
}

function NuevaClave {
    return ([guid]::NewGuid().ToString("N") +
            [guid]::NewGuid().ToString("N"))
}

if ($Prueba) {
    $proyecto = "refacciones_prueba"
    $puertos = @(16433,16434,16435)
    $puertoWeb = 3100
    $archivoEnv = ".env.prueba"
} else {
    $proyecto = "refacciones"
    $puertos = @(15433,15434,15435)
    $puertoWeb = 3000
    $archivoEnv = ".env"
}

if (Test-Path $archivoEnv) {
    throw "Ya existe $archivoEnv. No se sobrescribira."
}

if (-not $Prueba -and (Test-Path ".\backend\.env")) {
    throw "Ya existe backend/.env. Instalacion cancelada para proteger la configuracion actual."
}

$claveAdmin = NuevaClave
$claveApp = NuevaClave
$secreto = NuevaClave

$config = @"
POSTGRES_PASSWORD=$claveAdmin
PORT=$puertoWeb
DB_HOST=127.0.0.1
DB_USER=ref_dev_app
DB_PASSWORD=$claveApp
DB1_PORT=$($puertos[0])
DB1_NAME=refacciones_sucursal_1
DB2_PORT=$($puertos[1])
DB2_NAME=refacciones_sucursal_2
DB3_PORT=$($puertos[2])
DB3_NAME=refacciones_sucursal_3
SESSION_SECRET=$secreto
"@

$config | Set-Content $archivoEnv -Encoding ASCII

function Compose {
    docker compose --env-file $archivoEnv -p $proyecto @args
    Verificar "Error en Docker Compose"
}

Write-Host "Iniciando PostgreSQL..." -ForegroundColor Cyan
Compose up -d

for ($i = 1; $i -le 3; $i++) {

    $servicio = "nodo$i"
    $base = "refacciones_sucursal_$i"

    Write-Host "`nPreparando nodo $i..." -ForegroundColor Cyan

    $listo = $false

    for ($intento = 1; $intento -le 60; $intento++) {
        docker compose --env-file $archivoEnv -p $proyecto exec -T $servicio pg_isready -h 127.0.0.1 -U ref_dev_admin -d $base | Out-Null

        if ($LASTEXITCODE -eq 0) {
            $listo = $true
            break
        }

        Start-Sleep -Seconds 2
    }

    if (-not $listo) {
        throw "PostgreSQL no esta disponible en nodo $i"
    }

    $archivos = @(
        "database/roles.sql",
        "database/nodo$i/estructura.sql",
        "database/catalogos.sql",
        "database/nodo$i/clientes_vehiculos.sql",
        "database/nodo$i/operaciones.sql",
        "database/nodo$i/auditoria_demo.sql",
        "database/nodo$i/secuencias.sql"
    )

    if ($i -eq 1) {
        $archivos += @(
            "database/nodo1/autenticacion.sql",
            "database/nodo1/sesiones.sql",
            "database/nodo1/gestion_usuarios.sql"
        )
    }

    foreach ($archivo in $archivos) {
        Write-Host "Importando $archivo"

        $contenedor = Compose ps -q $servicio

        docker cp $archivo "${contenedor}:/tmp/importacion.sql"
        Verificar "Error al copiar $archivo"

        Compose exec -T $servicio psql -X -U ref_dev_admin -d $base -v ON_ERROR_STOP=1 -f /tmp/importacion.sql
    }

    "ALTER ROLE ref_dev_app WITH PASSWORD '$claveApp';" |
        docker compose --env-file $archivoEnv -p $proyecto exec -T $servicio psql -X -U ref_dev_admin -d $base -v ON_ERROR_STOP=1

    Verificar "Error al configurar usuario de aplicacion"

    Write-Host "Nodo $i instalado correctamente" -ForegroundColor Green
}

Push-Location backend

try {
    npm.cmd ci
    Verificar "Error al instalar dependencias"

    $env:DB_HOST = "127.0.0.1"
    $env:DB_USER = "ref_dev_app"
    $env:DB_PASSWORD = $claveApp
    $env:DB1_PORT = "$($puertos[0])"
    $env:DB1_NAME = "refacciones_sucursal_1"

    @'
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const pool = new Pool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB1_PORT),
    database: process.env.DB1_NAME
});

async function main() {
    const usuarios = [
        ["Administrador General", "administrador", 1, null],
        ["Empleado Villahermosa", "empleado_villahermosa", 2, 1],
        ["Empleado Teapa", "empleado_teapa", 2, 2],
        ["Empleado Tacotalpa", "empleado_tacotalpa", 2, 3]
    ];

    const crypto = require("crypto");

    for (const [nombre, usuario, rol, sucursal] of usuarios) {
        const password = crypto.randomBytes(12).toString("hex");
        const hash = await bcrypt.hash(password, 12);

        await pool.query(
            "INSERT INTO auth_refacciones.usuarios (nombre_completo, usuario, password_hash, id_rol, id_sucursal, activo) VALUES ($1,$2,$3,$4,$5,true)",
            [nombre, usuario, hash, rol, sucursal]
        );

        console.log(usuario + ": " + password);
    }
}

main()
    .catch(e => {
        console.error(e.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
'@ | node

    Verificar "Error al crear usuarios iniciales"
}
finally {
    Pop-Location

    foreach ($variable in @("DB_HOST","DB_USER","DB_PASSWORD","DB1_PORT","DB1_NAME")) {
        Remove-Item "Env:$variable" -ErrorAction SilentlyContinue
    }
}

if (-not $Prueba) {
    Copy-Item $archivoEnv ".\backend\.env"
}

Write-Host "`nINSTALACION COMPLETADA" -ForegroundColor Green
Write-Host "Guarda las contrasenas iniciales en un lugar seguro."

if ($Prueba) {
    Write-Host "Instalacion de prueba: puerto $puertoWeb"
} else {
    Write-Host "Para iniciar: cd backend; node index.js"
}


