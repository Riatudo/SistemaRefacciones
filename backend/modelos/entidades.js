class Entidad {
    #id;

    constructor(id) {
        this.#id = id;
    }

    get id() {
        return this.#id;
    }

    resumen() {
        return `Entidad ${this.id}`;
    }

    toJSON() {
        return { id: this.id };
    }
}

class Persona extends Entidad {
    constructor(id, nombre) {
        super(id);
        this.nombre = nombre;
    }

    resumen() {
        return this.nombre;
    }
}

class Cliente extends Persona {
    constructor(id, nombre, correo) {
        super(id, nombre);
        this.correo = correo;
    }

    resumen() {
        return `Cliente: ${this.nombre}`;
    }

    toJSON() {
        return {
            id: this.id,
            nombre: this.nombre,
            correo: this.correo
        };
    }
}

class Proveedor extends Persona {
    constructor(id, nombre, telefono) {
        super(id, nombre);
        this.telefono = telefono;
    }

    resumen() {
        return `Proveedor: ${this.nombre}`;
    }
}

class Refaccion extends Entidad {
    constructor(id, nombre, precio) {
        super(id);
        this.nombre = nombre;
        this.precio = Number(precio);
    }

    resumen() {
        return `${this.nombre}: $${this.precio}`;
    }
}

class Vehiculo extends Entidad {
    constructor(id, marca, modelo) {
        super(id);
        this.marca = marca;
        this.modelo = modelo;
    }
}

class Inventario extends Entidad {
    constructor(id, existencia) {
        super(id);
        this.existencia = existencia;
    }
}

class Movimiento extends Entidad {
    constructor(id, cantidad) {
        super(id);
        this.cantidad = cantidad;
    }

    impacto() {
        return 0;
    }
}

class Venta extends Movimiento {
    impacto() {
        return -this.cantidad;
    }
}

class Pedido extends Movimiento {
    impacto() {
        return this.cantidad;
    }
}

class RepositorioClientes {
    constructor(db) {
        this.db = db;
    }

    convertir(fila) {
        return new Cliente(
            fila.id_cliente,
            fila.nombre,
            fila.correo
        );
    }

    async listar() {
        const r = await this.db.query(
            "SELECT * FROM public.clientes ORDER BY id_cliente"
        );

        return r.rows.map(f => this.convertir(f));
    }

    async crear(nombre, apellido, correo, telefono) {
        const r = await this.db.query(
            `INSERT INTO public.clientes
             (nombre,apellido,correo,telefono)
             VALUES($1,$2,$3,$4) RETURNING *`,
            [nombre,apellido,correo,telefono]
        );

        return this.convertir(r.rows[0]);
    }

    async buscar(id) {
        const r = await this.db.query(
            "SELECT * FROM public.clientes WHERE id_cliente=$1",
            [id]
        );

        return r.rows.length
            ? this.convertir(r.rows[0]) : null;
    }

    async actualizar(id, nombre) {
        const r = await this.db.query(
            `UPDATE public.clientes SET nombre=$1
             WHERE id_cliente=$2 RETURNING *`,
            [nombre,id]
        );

        return r.rows.length
            ? this.convertir(r.rows[0]) : null;
    }

    async eliminar(id) {
        const r = await this.db.query(
            "DELETE FROM public.clientes WHERE id_cliente=$1",
            [id]
        );

        return r.rowCount === 1;
    }
}

module.exports = {
    Entidad, Persona, Cliente, Proveedor,
    Refaccion, Vehiculo, Inventario,
    Movimiento, Venta, Pedido,
    RepositorioClientes
};