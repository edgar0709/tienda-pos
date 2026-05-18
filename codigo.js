/**
 * FRONTEND: SISTEMA INTEGRAL LOGÍSTICO (POO)
 * Desarrollador: Edgar Niño Valencia
 */
class InventarioMaster {

    /**
     * CONSTRUCTOR: Inicializa todas las propiedades del sistema
     * - URL del backend, contenedor de tabla, modal y formulario
     * - Carrito de venta y persistencia del turno en LocalStorage
     */
    constructor() {
        this.url = 'http://localhost:3000/app/productos/';
        this.contenedor = document.querySelector('tbody');
        this.modal = new bootstrap.Modal(document.getElementById('Modalproductos'));
        this.form = document.getElementById('productoForm');
        
        // PERSISTENCIA DEL TURNO (LOCALSTORAGE)
        this.carrito = [];
        this.totalVendidoTurno = parseFloat(localStorage.getItem('totalTurno')) || 0;
        this.registroTurno = JSON.parse(localStorage.getItem('registroTurno')) || [];

        this.opcion = '';
        this.idEdit = 0;
        
        this.inputs = {
            desc: document.getElementById('descripcion'),
            prec: document.getElementById('Precio'),
            cant: document.getElementById('Cantidad'),
            busca: document.getElementById('inputBusca')
        };

        this.init();
    }

    /**
     * INIT: Punto de entrada del sistema
     * Registra todos los eventos del DOM:
     * buscador, botones de acción, formulario y login
     */
    init() {
        this.verificarSesion();
        this.cargar();
        this.actualizarVistaTurno();

        // Evento: buscar producto al presionar Enter
        this.inputs.busca.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.procesarBuscador(this.inputs.busca.value);
        });

        // Evento: delegación de clicks para botones dinámicos de la tabla y caja
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn) return;
            const id = btn.getAttribute('data-id');
            if (btn.classList.contains('btnEditar')) this.prepararEdicion(id);
            if (btn.classList.contains('btnBorrar')) this.confirmarBorrado(id);
            if (btn.classList.contains('btnAñadir')) this.procesarBuscador(id);
            if (btn.classList.contains('btnQuitar')) this.quitarDelCarrito(id);
        });

        // Evento: abrir modal para crear nuevo producto
        document.getElementById('btncrear').addEventListener('click', () => {
            this.form.reset(); this.opcion = 'crear'; this.modal.show();
        });

        document.getElementById('btnFacturar').addEventListener('click', () => this.finalizarVenta());
        document.getElementById('btnCierre').addEventListener('click', () => this.realizarArqueo());
        this.form.addEventListener('submit', (e) => { e.preventDefault(); this.guardar(); });

        // CORRECCIÓN PROTECTORA: Evita fallas si el contenedor ya se ocultó
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => { e.preventDefault(); this.login(); });
        }
    }

    /**
     * VERIFICAR SESIÓN: Comprueba si el usuario ya inició sesión
     * Si existe 'sesionActiva' en LocalStorage, oculta el login y muestra la app
     */
    verificarSesion() {
        if (localStorage.getItem('sesionActiva') === 'true') {
            document.getElementById('loginContainer').style.display = 'none';
            document.getElementById('appContainer').style.display = 'block';
        }
    }

    /**
     * LOGIN: Autenticación segura verificada desde el backend
     * Envía usuario y contraseña al servidor vía POST
     * Solo guarda sesión si el servidor responde con login: true
     */
    async login() {
        const userVal = document.getElementById('loginUser').value;
        const passVal = document.getElementById('loginPass').value;
        try {
            const res = await fetch('http://localhost:3000/app/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario: userVal, password: passVal })
            });
            const data = await res.json();
            if (res.ok && data.login) {
                localStorage.setItem('sesionActiva', 'true');
                location.reload();
            } else {
                alertify.error(data.error || 'Acceso denegado');
            }
        } catch (error) {
            alertify.error('Error de conexión con el servicio de autenticación');
        }
    }

    /**
     * CARGAR: Obtiene todos los productos desde el backend
     * Llama a renderizar() para pintar la tabla
     * y actualizarCapitalTotal() para calcular el valor del inventario
     */
    async cargar() {
        try {
            const res = await fetch(this.url);
            const data = await res.json();
            this.renderizar(data);
            this.actualizarCapitalTotal(data);
        } catch (error) {
            console.error("Error al cargar inventario:", error);
        }
    }

    /**
     * RENDERIZAR: Construye el HTML de la tabla de productos
     * Pinta badge rojo si stock < 15, verde si hay suficiente
     * Incluye botones de añadir al carrito, editar y borrar
     */
    renderizar(productos) {
        let html = '';
        productos.forEach(p => {
            const color = p.cantidad < 15 ? 'bg-danger' : 'bg-success';
            html += `<tr>
                <td class="text-info fw-bold">#${p.id}</td>
                <td style="color: #ffffff !important;">${p.Descripcion}</td>
                <td class="text-end" style="color: #ffcc00 !important;">$${p.precio}</td>
                <td class="text-center"><span class="badge ${color}">${p.cantidad} uds</span></td>
                <td class="text-center">
                    <div class="btn-group">
                        <button class="btn btn-sm btn-outline-success btnAñadir" data-id="${p.id}"><i class="bi bi-cart-plus"></i></button>
                        <button class="btn btn-sm btn-outline-primary btnEditar"  data-id="${p.id}"><i class="bi bi-pencil"></i></button>
                        <button class="btn btn-sm btn-outline-danger btnBorrar"   data-id="${p.id}"><i class="bi bi-trash"></i></button>
                    </div>
                </td>
            </tr>`;
        });
        this.contenedor.innerHTML = html;
    }

    /**
     * PROCESAR BUSCADOR: Busca producto por ID o nombre en el backend
     * Si existe y tiene stock, lo agrega al carrito o incrementa su cantidad
     * Controla el límite de stock para no vender más de lo disponible
     */
    async procesarBuscador(termino) {
        if (!termino) return;
        try {
            const res = await fetch(`${this.url}buscar/${termino}`);
            const data = await res.json();
            if (data.length > 0) {
                const p = data[0];
                if (p.cantidad <= 0) return alertify.error("Sin stock");
                const existe = this.carrito.find(i => i.id === p.id);
                if (existe) {
                    if (existe.cantidadVendida < p.cantidad) existe.cantidadVendida++;
                    else alertify.warning("Límite de stock");
                } else {
                    this.carrito.push({ ...p, cantidadVendida: 1 });
                }
                this.inputs.busca.value = '';
                this.dibujarCaja();
            } else {
                alertify.error("No existe");
            }
        } catch (error) {
            alertify.error("Error al buscar producto");
        }
    }

    /**
     * QUITAR DEL CARRITO: Elimina un producto de la caja registradora
     * Filtra el carrito por ID y redibuja la caja actualizada
     */
    quitarDelCarrito(id) {
        this.carrito = this.carrito.filter(item => item.id != id);
        this.dibujarCaja();
        alertify.message("Producto retirado");
    }

    /**
     * DIBUJAR CAJA: Renderiza el listado de productos en la caja registradora
     * Calcula el subtotal por producto y el total general a pagar
     * Muestra botón de quitar por cada ítem del carrito
     */
    dibujarCaja() {
        const lista = document.getElementById('listaCaja');
        let html = '', total = 0;
        this.carrito.forEach(i => {
            const sub = i.precio * i.cantidadVendida; total += sub;
            html += `<li class="list-group-item bg-dark text-white border-success d-flex justify-content-between align-items-center">
                <span><b>${i.Descripcion}</b> (x${i.cantidadVendida})</span>
                <div>
                    <span class="badge bg-success me-2">$${sub}</span>
                    <button class="btn btn-sm btn-danger btnQuitar" data-id="${i.id}"><i class="bi bi-trash"></i></button>
                </div>
            </li>`;
        });
        lista.innerHTML = html || '<li class="list-group-item bg-dark text-muted">Caja vacía</li>';
        document.getElementById('totalCaja').innerText = total.toLocaleString();
    }

    /**
     * FINALIZAR VENTA: Envía el carrito al backend para descontar el inventario
     * El servidor valida el stock antes de procesar (doble seguridad)
     * Si el servidor rechaza la venta, muestra el error exacto al cajero
     * Si es exitosa, acumula el total del turno y persiste en LocalStorage
     */
    async finalizarVenta() {
        if (this.carrito.length === 0) return;
        try {
            const res = await fetch(`${this.url}vender`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ carrito: this.carrito })
            });
            const data = await res.json();

            if (!res.ok) {
                return alertify.alert("ERROR DE INVENTARIO", data.error || "No se pudo procesar la venta");
            }

            const totalVenta = this.carrito.reduce((acc, i) => acc + (i.precio * i.cantidadVendida), 0);
            this.totalVendidoTurno += totalVenta;
            this.carrito.forEach(i => {
                const reg = this.registroTurno.find(r => r.id === i.id);
                if (reg) reg.cantTotal += i.cantidadVendida;
                else this.registroTurno.push({ id: i.id, desc: i.Descripcion, cantTotal: i.cantidadVendida });
            });

            localStorage.setItem('totalTurno', this.totalVendidoTurno);
            localStorage.setItem('registroTurno', JSON.stringify(this.registroTurno));

            this.carrito = [];
            this.dibujarCaja();
            await this.cargar();
            this.actualizarVistaTurno();
            alertify.success("Venta facturada y descontada");
        } catch (error) {
            alertify.error("Error crítico de comunicación con el servidor");
        }
    }

    /**
     * ACTUALIZAR VISTA TURNO: Refresca el valor total facturado en pantalla
     * Lee el acumulado del turno y lo muestra formateado en el panel superior
     */
    actualizarVistaTurno() {
        document.getElementById('valFacturadoTurno').innerText = this.totalVendidoTurno.toLocaleString();
    }

    /**
     * ACTUALIZAR CAPITAL TOTAL: Calcula el valor total del inventario
     * Multiplica precio x cantidad de cada producto y muestra la suma total
     */
    actualizarCapitalTotal(data) {
        const total = data.reduce((acc, p) => acc + (p.precio * p.cantidad), 0);
        document.getElementById('valTotalInv').innerText = total.toLocaleString();
    }

    /**
     * GUARDAR: Crea o edita un producto según el modo activo (opcion)
     * Envía POST para crear o PUT para editar al backend
     * Maneja errores de conexión y respuestas fallidas del servidor
     */
    async guardar() {
        const item = {
            Descripcion: this.inputs.desc.value,
            Precio:      parseFloat(this.inputs.prec.value),
            Cantidad:    parseInt(this.inputs.cant.value)
        };
        const config = {
            method:  this.opcion === 'crear' ? 'POST' : 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify(item)
        };
        try {
            const res  = await fetch(this.opcion === 'crear' ? this.url : this.url + this.idEdit, config);
            const data = await res.json();
            if (res.ok) {
                this.modal.hide();
                this.cargar();
                alertify.success("Operación exitosa");
            } else {
                alertify.error(data.error || "Error al procesar la solicitud");
            }
        } catch (error) {
            alertify.error("Error de conexión al guardar");
        }
    }

    /**
     * PREPARAR EDICIÓN: Busca el producto por ID y carga sus datos en el modal
     * Cambia el modo a 'editar' y guarda el ID del producto a modificar
     */
    async prepararEdicion(id) {
        try {
            const res  = await fetch(`${this.url}buscar/${id}`);
            const data = await res.json();
            if (data.length > 0) {
                const p = data[0];
                this.idEdit = p.id;
                this.inputs.desc.value = p.Descripcion;
                this.inputs.prec.value = p.precio;
                this.inputs.cant.value = p.cantidad;
                this.opcion = 'editar';
                this.modal.show();
            }
        } catch (error) {
            alertify.error("Error al recuperar datos del producto");
        }
    }

    /**
     * CONFIRMAR BORRADO: Muestra diálogo de confirmación antes de eliminar
     * Si el usuario acepta, envía DELETE al backend y recarga la tabla
     * Maneja errores de conexión y respuestas fallidas del servidor
     */
    confirmarBorrado(id) {
        alertify.confirm('BORRAR', '¿Eliminar de la DB?', async () => {
            try {
                const res  = await fetch(this.url + id, { method: 'DELETE' });
                const data = await res.json();
                if (res.ok) {
                    this.cargar();
                    alertify.success("Producto eliminado");
                } else {
                    alertify.error(data.error || "No se pudo eliminar");
                }
            } catch (error) {
                alertify.error("Error de conexión al eliminar");
            }
        }, null);
    }

    /**
     * REALIZAR ARQUEO: Muestra el resumen del cierre de turno
     * Detalla el total facturado y cada producto vendido con sus unidades
     * Al dar click en OK, limpia el LocalStorage y reinicia el contador visual a $0 de forma real
     */
    realizarArqueo() {
        if (this.totalVendidoTurno === 0 && this.registroTurno.length === 0) {
            return alertify.message("No hay ventas registradas en este turno");
        }

        let det = `<div style="text-align: left; color: #000 !important;">
            <b>TOTAL FACTURADO: $${this.totalVendidoTurno.toLocaleString()}</b><br><hr>`;
        this.registroTurno.forEach(r => det += `• <b>${r.desc}</b>: ${r.cantTotal} uds<br>`);
        det += `</div>`;
        
        // CORRECCIÓN DEFINITIVA: El callback se ejecuta cuando el usuario presiona "OK" en la alerta
        alertify.alert("CIERRE DE TURNO", det, () => {
            localStorage.removeItem('totalTurno');
            localStorage.removeItem('registroTurno');
            this.totalVendidoTurno = 0;
            this.registroTurno = [];
            this.actualizarVistaTurno();
            alertify.success("Turno finalizado exitosamente. Valores reiniciados.");
        });
    }
}

// ARRANQUE: Instancia la clase principal cuando el DOM esté completamente cargado
document.addEventListener('DOMContentLoaded', () => { new InventarioMaster(); });