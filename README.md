# Sistema de Refacciones

Sistema de gestion de refacciones con bases de datos distribuidas
para tres sucursales: Villahermosa, Teapa y Tacotalpa.

## Tecnologias

- Node.js y Express
- PostgreSQL 16
- Docker y Docker Compose
- HTML, CSS y JavaScript
- bcrypt y express-session

## Requisitos

- Windows con PowerShell
- Docker Desktop iniciado
- Node.js y npm
- Git

## Instalacion automatica

1. Clonar el repositorio:

    git clone https://github.com/Riatudo/SistemaRefacciones.git

2. Entrar a la carpeta:

    cd SistemaRefacciones

3. Ejecutar el instalador:

    powershell -ExecutionPolicy Bypass -File .\instalar.ps1

Realizar la instalacion en una computadora sin una configuracion
previa del sistema y con los puertos requeridos disponibles.

El instalador crea las bases de datos, importa los registros,
instala las dependencias y genera cuatro usuarios iniciales.

Guardar las contrasenas generadas en un lugar seguro.

## Iniciar el sistema

    cd backend
    node index.js

Abrir http://localhost:3000 en el navegador.

## Sucursales

| Nodo | Sucursal | Puerto predeterminado |
|---|---|---|
| 1 | Villahermosa | 15433 |
| 2 | Teapa | 15434 |
| 3 | Tacotalpa | 15435 |

## Modulos

- Dashboard
- Clientes
- Vehiculos
- Refacciones
- Categorias
- Inventarios
- Ventas
- Pedidos
- Proveedores
- Sucursales
- Bases de datos
- Monitoreo
- Auditoria
- Usuarios y accesos

## Usuarios y seguridad

El administrador tiene acceso general al sistema.
Los empleados tienen acceso limitado a su sucursal.

Las contrasenas se almacenan mediante bcrypt.
Las sesiones se almacenan en PostgreSQL.
El inicio de sesion cuenta con limite de intentos.

## Arquitectura distribuida

El sistema utiliza tres nodos PostgreSQL independientes
conectados mediante un backend centralizado en Node.js.

Los datos operativos se distribuyen horizontalmente.
Los catalogos se mantienen en los tres nodos.
La autenticacion se administra desde el nodo 1.

## Reiniciar los contenedores

Desde la carpeta principal:

    docker compose -p refacciones up -d

## Detener los contenedores

    docker compose -p refacciones stop

## Datos de demostracion

El proyecto incluye registros ficticios para probar
las funcionalidades del sistema.

Las credenciales y los respaldos privados no forman
parte del repositorio.

## Disponibilidad y recuperacion de nodos

El backend maneja los errores de conexion de los pools PostgreSQL
para evitar que el servidor termine al detener un contenedor.

Si Teapa o Tacotalpa dejan de estar disponibles, el sistema
permite consultar la informacion de los nodos restantes.

Villahermosa constituye un punto unico de fallo para la
autenticacion y las sesiones. Su desconexion afecta el acceso
a las operaciones protegidas de todas las sucursales.

Al restablecer los contenedores, el sistema puede recuperar
las conexiones sin reiniciar el backend.

