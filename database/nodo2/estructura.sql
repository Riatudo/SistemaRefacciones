--
-- PostgreSQL database dump
--

\restrict oHPHRC63NQkDS0YAhILYt9JcvKy23zUBYHRqutHb3msNGbADcf5b54encXiJgNA

-- Dumped from database version 16.16 (Debian 16.16-1.pgdg13+1)
-- Dumped by pg_dump version 16.16 (Debian 16.16-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auditoria_refacciones; Type: SCHEMA; Schema: -; Owner: ref_dev_admin
--

CREATE SCHEMA auditoria_refacciones;


ALTER SCHEMA auditoria_refacciones OWNER TO ref_dev_admin;

--
-- Name: registrar_cambio(); Type: FUNCTION; Schema: auditoria_refacciones; Owner: ref_dev_admin
--

CREATE FUNCTION auditoria_refacciones.registrar_cambio() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
    anterior JSONB;
    nuevo JSONB;
    registro JSONB;
    clave TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        anterior := NULL;
        nuevo := to_jsonb(NEW);
    ELSIF TG_OP = 'DELETE' THEN
        anterior := to_jsonb(OLD);
        nuevo := NULL;
    ELSE
        anterior := to_jsonb(OLD);
        nuevo := to_jsonb(NEW);
    END IF;

    registro := COALESCE(nuevo, anterior);

    IF TG_TABLE_NAME = 'inventarios' THEN
        clave := registro ->> 'id_inventario';
    ELSIF TG_TABLE_NAME = 'pedidos' THEN
        clave := registro ->> 'id_pedido';
    END IF;

    INSERT INTO auditoria_refacciones.eventos (
        usuario_bd,
        tabla_afectada,
        operacion,
        id_registro,
        datos_anteriores,
        datos_nuevos
    )
    VALUES (
        session_user,
        TG_TABLE_NAME,
        TG_OP,
        clave,
        anterior,
        nuevo
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION auditoria_refacciones.registrar_cambio() OWNER TO ref_dev_admin;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: eventos; Type: TABLE; Schema: auditoria_refacciones; Owner: ref_dev_admin
--

CREATE TABLE auditoria_refacciones.eventos (
    id_evento bigint NOT NULL,
    fecha_hora timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    usuario_bd text NOT NULL,
    tabla_afectada text NOT NULL,
    operacion text NOT NULL,
    id_registro text,
    datos_anteriores jsonb,
    datos_nuevos jsonb
);


ALTER TABLE auditoria_refacciones.eventos OWNER TO ref_dev_admin;

--
-- Name: eventos_id_evento_seq; Type: SEQUENCE; Schema: auditoria_refacciones; Owner: ref_dev_admin
--

ALTER TABLE auditoria_refacciones.eventos ALTER COLUMN id_evento ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME auditoria_refacciones.eventos_id_evento_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categorias; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.categorias (
    id_categoria integer NOT NULL,
    nombre character varying(80) NOT NULL,
    descripcion text
);


ALTER TABLE public.categorias OWNER TO ref_dev_admin;

--
-- Name: categorias_id_categoria_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.categorias_id_categoria_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.categorias_id_categoria_seq OWNER TO ref_dev_admin;

--
-- Name: categorias_id_categoria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.categorias_id_categoria_seq OWNED BY public.categorias.id_categoria;


--
-- Name: clientes; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.clientes (
    id_cliente integer NOT NULL,
    nombre character varying(80) NOT NULL,
    apellido character varying(100) NOT NULL,
    correo character varying(120),
    telefono character varying(20)
);


ALTER TABLE public.clientes OWNER TO ref_dev_admin;

--
-- Name: clientes_id_cliente_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.clientes_id_cliente_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.clientes_id_cliente_seq OWNER TO ref_dev_admin;

--
-- Name: clientes_id_cliente_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.clientes_id_cliente_seq OWNED BY public.clientes.id_cliente;


--
-- Name: detalle_venta; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.detalle_venta (
    id_detalle integer NOT NULL,
    id_venta integer NOT NULL,
    id_refaccion integer NOT NULL,
    cantidad integer NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    subtotal numeric(12,2) NOT NULL,
    CONSTRAINT detalle_venta_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT detalle_venta_precio_unitario_check CHECK ((precio_unitario >= (0)::numeric)),
    CONSTRAINT detalle_venta_subtotal_check CHECK ((subtotal >= (0)::numeric))
);


ALTER TABLE public.detalle_venta OWNER TO ref_dev_admin;

--
-- Name: detalle_venta_id_detalle_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.detalle_venta_id_detalle_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.detalle_venta_id_detalle_seq OWNER TO ref_dev_admin;

--
-- Name: detalle_venta_id_detalle_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.detalle_venta_id_detalle_seq OWNED BY public.detalle_venta.id_detalle;


--
-- Name: inventarios; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.inventarios (
    id_inventario integer NOT NULL,
    id_sucursal integer NOT NULL,
    id_refaccion integer NOT NULL,
    existencia integer NOT NULL,
    stock_minimo integer NOT NULL,
    CONSTRAINT inventarios_existencia_check CHECK ((existencia >= 0)),
    CONSTRAINT inventarios_stock_minimo_check CHECK ((stock_minimo >= 0))
);


ALTER TABLE public.inventarios OWNER TO ref_dev_admin;

--
-- Name: inventarios_id_inventario_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.inventarios_id_inventario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.inventarios_id_inventario_seq OWNER TO ref_dev_admin;

--
-- Name: inventarios_id_inventario_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.inventarios_id_inventario_seq OWNED BY public.inventarios.id_inventario;


--
-- Name: pedidos; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.pedidos (
    id_pedido integer NOT NULL,
    id_sucursal integer NOT NULL,
    id_proveedor integer NOT NULL,
    id_refaccion integer NOT NULL,
    cantidad integer NOT NULL,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    estado character varying(20) NOT NULL,
    CONSTRAINT pedidos_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT pedidos_estado_check CHECK (((estado)::text = ANY (ARRAY[('PENDIENTE'::character varying)::text, ('SOLICITADO'::character varying)::text, ('RECIBIDO'::character varying)::text, ('CANCELADO'::character varying)::text])))
);


ALTER TABLE public.pedidos OWNER TO ref_dev_admin;

--
-- Name: pedidos_id_pedido_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.pedidos_id_pedido_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.pedidos_id_pedido_seq OWNER TO ref_dev_admin;

--
-- Name: pedidos_id_pedido_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.pedidos_id_pedido_seq OWNED BY public.pedidos.id_pedido;


--
-- Name: proveedores; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.proveedores (
    id_proveedor integer NOT NULL,
    nombre character varying(120) NOT NULL,
    telefono character varying(20),
    correo character varying(120)
);


ALTER TABLE public.proveedores OWNER TO ref_dev_admin;

--
-- Name: proveedores_id_proveedor_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.proveedores_id_proveedor_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.proveedores_id_proveedor_seq OWNER TO ref_dev_admin;

--
-- Name: proveedores_id_proveedor_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.proveedores_id_proveedor_seq OWNED BY public.proveedores.id_proveedor;


--
-- Name: refacciones; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.refacciones (
    id_refaccion integer NOT NULL,
    id_categoria integer NOT NULL,
    id_proveedor integer NOT NULL,
    nombre character varying(120) NOT NULL,
    descripcion text,
    precio numeric(10,2) NOT NULL,
    CONSTRAINT refacciones_precio_check CHECK ((precio >= (0)::numeric))
);


ALTER TABLE public.refacciones OWNER TO ref_dev_admin;

--
-- Name: refacciones_id_refaccion_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.refacciones_id_refaccion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.refacciones_id_refaccion_seq OWNER TO ref_dev_admin;

--
-- Name: refacciones_id_refaccion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.refacciones_id_refaccion_seq OWNED BY public.refacciones.id_refaccion;


--
-- Name: sucursales; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.sucursales (
    id_sucursal integer NOT NULL,
    nombre character varying(100) NOT NULL,
    direccion character varying(200) NOT NULL,
    telefono character varying(20)
);


ALTER TABLE public.sucursales OWNER TO ref_dev_admin;

--
-- Name: sucursales_id_sucursal_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.sucursales_id_sucursal_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sucursales_id_sucursal_seq OWNER TO ref_dev_admin;

--
-- Name: sucursales_id_sucursal_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.sucursales_id_sucursal_seq OWNED BY public.sucursales.id_sucursal;


--
-- Name: vehiculos; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.vehiculos (
    id_vehiculo integer NOT NULL,
    id_cliente integer NOT NULL,
    modelo character varying(60) NOT NULL,
    marca character varying(50) NOT NULL,
    anio smallint,
    placa character varying(15),
    CONSTRAINT vehiculos_anio_check CHECK (((anio >= 1900) AND (anio <= 2100)))
);


ALTER TABLE public.vehiculos OWNER TO ref_dev_admin;

--
-- Name: vehiculos_id_vehiculo_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.vehiculos_id_vehiculo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vehiculos_id_vehiculo_seq OWNER TO ref_dev_admin;

--
-- Name: vehiculos_id_vehiculo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.vehiculos_id_vehiculo_seq OWNED BY public.vehiculos.id_vehiculo;


--
-- Name: ventas; Type: TABLE; Schema: public; Owner: ref_dev_admin
--

CREATE TABLE public.ventas (
    id_venta integer NOT NULL,
    id_sucursal integer NOT NULL,
    id_cliente integer NOT NULL,
    id_vehiculo integer NOT NULL,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    total numeric(12,2) NOT NULL,
    CONSTRAINT ventas_total_check CHECK ((total >= (0)::numeric))
);


ALTER TABLE public.ventas OWNER TO ref_dev_admin;

--
-- Name: ventas_id_venta_seq; Type: SEQUENCE; Schema: public; Owner: ref_dev_admin
--

CREATE SEQUENCE public.ventas_id_venta_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ventas_id_venta_seq OWNER TO ref_dev_admin;

--
-- Name: ventas_id_venta_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: ref_dev_admin
--

ALTER SEQUENCE public.ventas_id_venta_seq OWNED BY public.ventas.id_venta;


--
-- Name: categorias id_categoria; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.categorias ALTER COLUMN id_categoria SET DEFAULT nextval('public.categorias_id_categoria_seq'::regclass);


--
-- Name: clientes id_cliente; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.clientes ALTER COLUMN id_cliente SET DEFAULT nextval('public.clientes_id_cliente_seq'::regclass);


--
-- Name: detalle_venta id_detalle; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.detalle_venta ALTER COLUMN id_detalle SET DEFAULT nextval('public.detalle_venta_id_detalle_seq'::regclass);


--
-- Name: inventarios id_inventario; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.inventarios ALTER COLUMN id_inventario SET DEFAULT nextval('public.inventarios_id_inventario_seq'::regclass);


--
-- Name: pedidos id_pedido; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.pedidos ALTER COLUMN id_pedido SET DEFAULT nextval('public.pedidos_id_pedido_seq'::regclass);


--
-- Name: proveedores id_proveedor; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.proveedores ALTER COLUMN id_proveedor SET DEFAULT nextval('public.proveedores_id_proveedor_seq'::regclass);


--
-- Name: refacciones id_refaccion; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.refacciones ALTER COLUMN id_refaccion SET DEFAULT nextval('public.refacciones_id_refaccion_seq'::regclass);


--
-- Name: sucursales id_sucursal; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.sucursales ALTER COLUMN id_sucursal SET DEFAULT nextval('public.sucursales_id_sucursal_seq'::regclass);


--
-- Name: vehiculos id_vehiculo; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.vehiculos ALTER COLUMN id_vehiculo SET DEFAULT nextval('public.vehiculos_id_vehiculo_seq'::regclass);


--
-- Name: ventas id_venta; Type: DEFAULT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.ventas ALTER COLUMN id_venta SET DEFAULT nextval('public.ventas_id_venta_seq'::regclass);


--
-- Name: eventos eventos_pkey; Type: CONSTRAINT; Schema: auditoria_refacciones; Owner: ref_dev_admin
--

ALTER TABLE ONLY auditoria_refacciones.eventos
    ADD CONSTRAINT eventos_pkey PRIMARY KEY (id_evento);


--
-- Name: categorias categorias_nombre_key; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_nombre_key UNIQUE (nombre);


--
-- Name: categorias categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id_categoria);


--
-- Name: clientes clientes_correo_key; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.clientes
    ADD CONSTRAINT clientes_correo_key UNIQUE (correo);


--
-- Name: clientes clientes_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.clientes
    ADD CONSTRAINT clientes_pkey PRIMARY KEY (id_cliente);


--
-- Name: detalle_venta detalle_venta_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.detalle_venta
    ADD CONSTRAINT detalle_venta_pkey PRIMARY KEY (id_detalle);


--
-- Name: inventarios inventarios_id_sucursal_id_refaccion_key; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT inventarios_id_sucursal_id_refaccion_key UNIQUE (id_sucursal, id_refaccion);


--
-- Name: inventarios inventarios_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT inventarios_pkey PRIMARY KEY (id_inventario);


--
-- Name: pedidos pedidos_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_pkey PRIMARY KEY (id_pedido);


--
-- Name: proveedores proveedores_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.proveedores
    ADD CONSTRAINT proveedores_pkey PRIMARY KEY (id_proveedor);


--
-- Name: refacciones refacciones_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.refacciones
    ADD CONSTRAINT refacciones_pkey PRIMARY KEY (id_refaccion);


--
-- Name: sucursales sucursales_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.sucursales
    ADD CONSTRAINT sucursales_pkey PRIMARY KEY (id_sucursal);


--
-- Name: vehiculos vehiculos_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.vehiculos
    ADD CONSTRAINT vehiculos_pkey PRIMARY KEY (id_vehiculo);


--
-- Name: vehiculos vehiculos_placa_key; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.vehiculos
    ADD CONSTRAINT vehiculos_placa_key UNIQUE (placa);


--
-- Name: ventas ventas_pkey; Type: CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT ventas_pkey PRIMARY KEY (id_venta);


--
-- Name: idx_detalle_venta_venta; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_detalle_venta_venta ON public.detalle_venta USING btree (id_venta);


--
-- Name: idx_pedidos_sucursal; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_pedidos_sucursal ON public.pedidos USING btree (id_sucursal);


--
-- Name: idx_refacciones_categoria; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_refacciones_categoria ON public.refacciones USING btree (id_categoria);


--
-- Name: idx_refacciones_proveedor; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_refacciones_proveedor ON public.refacciones USING btree (id_proveedor);


--
-- Name: idx_vehiculos_cliente; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_vehiculos_cliente ON public.vehiculos USING btree (id_cliente);


--
-- Name: idx_ventas_cliente; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_ventas_cliente ON public.ventas USING btree (id_cliente);


--
-- Name: idx_ventas_sucursal; Type: INDEX; Schema: public; Owner: ref_dev_admin
--

CREATE INDEX idx_ventas_sucursal ON public.ventas USING btree (id_sucursal);


--
-- Name: inventarios trg_auditoria_inventarios; Type: TRIGGER; Schema: public; Owner: ref_dev_admin
--

CREATE TRIGGER trg_auditoria_inventarios AFTER INSERT OR DELETE OR UPDATE ON public.inventarios FOR EACH ROW EXECUTE FUNCTION auditoria_refacciones.registrar_cambio();


--
-- Name: pedidos trg_auditoria_pedidos; Type: TRIGGER; Schema: public; Owner: ref_dev_admin
--

CREATE TRIGGER trg_auditoria_pedidos AFTER INSERT OR DELETE OR UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION auditoria_refacciones.registrar_cambio();


--
-- Name: detalle_venta detalle_venta_id_refaccion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.detalle_venta
    ADD CONSTRAINT detalle_venta_id_refaccion_fkey FOREIGN KEY (id_refaccion) REFERENCES public.refacciones(id_refaccion);


--
-- Name: detalle_venta detalle_venta_id_venta_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.detalle_venta
    ADD CONSTRAINT detalle_venta_id_venta_fkey FOREIGN KEY (id_venta) REFERENCES public.ventas(id_venta);


--
-- Name: inventarios inventarios_id_refaccion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT inventarios_id_refaccion_fkey FOREIGN KEY (id_refaccion) REFERENCES public.refacciones(id_refaccion);


--
-- Name: inventarios inventarios_id_sucursal_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT inventarios_id_sucursal_fkey FOREIGN KEY (id_sucursal) REFERENCES public.sucursales(id_sucursal);


--
-- Name: pedidos pedidos_id_proveedor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES public.proveedores(id_proveedor);


--
-- Name: pedidos pedidos_id_refaccion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_id_refaccion_fkey FOREIGN KEY (id_refaccion) REFERENCES public.refacciones(id_refaccion);


--
-- Name: pedidos pedidos_id_sucursal_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_id_sucursal_fkey FOREIGN KEY (id_sucursal) REFERENCES public.sucursales(id_sucursal);


--
-- Name: refacciones refacciones_id_categoria_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.refacciones
    ADD CONSTRAINT refacciones_id_categoria_fkey FOREIGN KEY (id_categoria) REFERENCES public.categorias(id_categoria);


--
-- Name: refacciones refacciones_id_proveedor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.refacciones
    ADD CONSTRAINT refacciones_id_proveedor_fkey FOREIGN KEY (id_proveedor) REFERENCES public.proveedores(id_proveedor);


--
-- Name: vehiculos vehiculos_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.vehiculos
    ADD CONSTRAINT vehiculos_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.clientes(id_cliente);


--
-- Name: ventas ventas_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT ventas_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.clientes(id_cliente);


--
-- Name: ventas ventas_id_sucursal_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT ventas_id_sucursal_fkey FOREIGN KEY (id_sucursal) REFERENCES public.sucursales(id_sucursal);


--
-- Name: ventas ventas_id_vehiculo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ref_dev_admin
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT ventas_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES public.vehiculos(id_vehiculo);


--
-- Name: SCHEMA auditoria_refacciones; Type: ACL; Schema: -; Owner: ref_dev_admin
--

GRANT USAGE ON SCHEMA auditoria_refacciones TO ref_dev_app;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT USAGE ON SCHEMA public TO ref_dev_app;


--
-- Name: TABLE eventos; Type: ACL; Schema: auditoria_refacciones; Owner: ref_dev_admin
--

GRANT SELECT ON TABLE auditoria_refacciones.eventos TO ref_dev_app;


--
-- Name: TABLE categorias; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.categorias TO ref_dev_app;


--
-- Name: SEQUENCE categorias_id_categoria_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.categorias_id_categoria_seq TO ref_dev_app;


--
-- Name: TABLE clientes; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.clientes TO ref_dev_app;


--
-- Name: SEQUENCE clientes_id_cliente_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.clientes_id_cliente_seq TO ref_dev_app;


--
-- Name: TABLE detalle_venta; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT ON TABLE public.detalle_venta TO ref_dev_app;


--
-- Name: SEQUENCE detalle_venta_id_detalle_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.detalle_venta_id_detalle_seq TO ref_dev_app;


--
-- Name: TABLE inventarios; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT ON TABLE public.inventarios TO ref_dev_app;


--
-- Name: COLUMN inventarios.id_sucursal; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT INSERT(id_sucursal) ON TABLE public.inventarios TO ref_dev_app;


--
-- Name: COLUMN inventarios.id_refaccion; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT INSERT(id_refaccion) ON TABLE public.inventarios TO ref_dev_app;


--
-- Name: COLUMN inventarios.existencia; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT INSERT(existencia),UPDATE(existencia) ON TABLE public.inventarios TO ref_dev_app;


--
-- Name: COLUMN inventarios.stock_minimo; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT INSERT(stock_minimo) ON TABLE public.inventarios TO ref_dev_app;


--
-- Name: SEQUENCE inventarios_id_inventario_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.inventarios_id_inventario_seq TO ref_dev_app;


--
-- Name: TABLE pedidos; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.pedidos TO ref_dev_app;


--
-- Name: SEQUENCE pedidos_id_pedido_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.pedidos_id_pedido_seq TO ref_dev_app;


--
-- Name: TABLE proveedores; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.proveedores TO ref_dev_app;


--
-- Name: SEQUENCE proveedores_id_proveedor_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE,UPDATE ON SEQUENCE public.proveedores_id_proveedor_seq TO ref_dev_app;


--
-- Name: TABLE refacciones; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.refacciones TO ref_dev_app;


--
-- Name: SEQUENCE refacciones_id_refaccion_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.refacciones_id_refaccion_seq TO ref_dev_app;


--
-- Name: TABLE sucursales; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT ON TABLE public.sucursales TO ref_dev_app;


--
-- Name: SEQUENCE sucursales_id_sucursal_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.sucursales_id_sucursal_seq TO ref_dev_app;


--
-- Name: TABLE vehiculos; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.vehiculos TO ref_dev_app;


--
-- Name: SEQUENCE vehiculos_id_vehiculo_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.vehiculos_id_vehiculo_seq TO ref_dev_app;


--
-- Name: TABLE ventas; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT SELECT,INSERT ON TABLE public.ventas TO ref_dev_app;


--
-- Name: SEQUENCE ventas_id_venta_seq; Type: ACL; Schema: public; Owner: ref_dev_admin
--

GRANT USAGE ON SEQUENCE public.ventas_id_venta_seq TO ref_dev_app;


--
-- PostgreSQL database dump complete
--

\unrestrict oHPHRC63NQkDS0YAhILYt9JcvKy23zUBYHRqutHb3msNGbADcf5b54encXiJgNA



-- Permisos adicionales para CRUD
GRANT DELETE ON
    public.clientes,
    public.vehiculos,
    public.categorias,
    public.proveedores,
    public.refacciones,
    public.inventarios
TO ref_dev_app;
