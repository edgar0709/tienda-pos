/**
 * BACKEND: SERVIDOR POS PROFESIONAL (BLINDADO)
 * Desarrollador: Edgar Niño Valencia
 * Mejoras aplicadas: mysql2/promise, validación de stock, control de errores y login en backend.
 */
const express = require('express');
const mysql = require('mysql2/promise'); // Migración a promesas nativas
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Configuración de la conexión utilizando promesas
let conexion;
async function conectarDB() {
    try {
        conexion = await mysql.createConnection({
            host: '127.0.0.1',
            user: 'root',
            password: '',
            database: 'tienda1'
        });
        console.log('¡Conectado exitosamente a la DB tienda1 con mysql2!');
    } catch (error) {
        console.error('Error al conectar a MySQL:', error);
    }
}
conectarDB();

/**
 * NUEVA RUTA: AUTENTICACIÓN SEGURA EN EL BACKEND
 */
app.post('/app/login', async (req, res) => {
    const { usuario, password } = req.body;
    try {
        // En producción puedes migrar esto a una tabla 'usuarios'. 
        // Por ahora lo protegemos en el entorno del servidor para sacarlo del navegador.
        if (usuario === 'Edgar' && password === '0709') {
            res.send({ login: true, mensaje: "Acceso concedido" });
        } else {
            res.status(401).send({ login: false, error: "Usuario o contraseña incorrectos" });
        }
    } catch (error) {
        res.status(500).send({ error: "Error en el servidor de autenticación" });
    }
});

/**
 * GET: Listar todos los productos
 */
app.get('/app/productos/', async (req, res) => {
    try {
        const [filas] = await conexion.query('SELECT * FROM productos');
        res.send(filas);
    } catch (error) {
        res.status(500).send({ error: "Error al obtener los productos: " + error.message });
    }
});

/**
 * GET: Buscar producto por ID o Nombre
 */
app.get('/app/productos/buscar/:termino', async (req, res) => {
    const termino = req.params.termino;
    const sql = "SELECT * FROM productos WHERE id = ? OR Descripcion LIKE ?";
    try {
        const [resultados] = await conexion.query(sql, [termino, `%${termino}%`]);
        res.send(resultados);
    } catch (error) {
        res.status(500).send({ error: "Error en la búsqueda: " + error.message });
    }
});

/**
 * POST: PROCESAR VENTA (CON VALIDACIÓN CRÍTICA DE STOCK)
 */
app.post('/app/productos/vender', async (req, res) => {
    const { carrito } = req.body;
    
    try {
        // PASO 1: Verificar stock de TODO el carrito antes de modificar la DB
        for (const item of carrito) {
            const [producto] = await conexion.query('SELECT cantidad, Descripcion FROM productos WHERE id = ?', [item.id]);
            
            if (producto.length === 0) {
                return res.status(404).send({ error: `El producto con ID ${item.id} no existe.` });
            }
            
            if (producto[0].cantidad < item.cantidadVendida) {
                return res.status(400).send({ 
                    error: `Stock insuficiente para: ${producto[0].Descripcion}. Disponible: ${producto[0].cantidad} uds.` 
                });
            }
        }

        // PASO 2: Si todo el stock es correcto, se procesa la resta de inventario
        for (const item of carrito) {
            const sql = "UPDATE productos SET cantidad = cantidad - ? WHERE id = ?";
            await conexion.query(sql, [item.cantidadVendida, item.id]);
        }
        
        res.send({ mensaje: "Inventario actualizado en XAMPP de forma real y segura" });
    } catch (error) {
        res.status(500).send({ error: "Fallo crítico en el proceso de venta: " + error.message });
    }
});

/**
 * CRUD: Control de errores estricto en inserción, edición y borrado
 */
app.post('/app/productos/', async (req, res) => {
    const data = { Descripcion: req.body.Descripcion, precio: req.body.Precio, cantidad: req.body.Cantidad };
    try {
        await conexion.query('INSERT INTO productos SET ?', [data]);
        res.send({ m: "ok" });
    } catch (error) {
        res.status(500).send({ error: "Error al crear producto: " + error.message });
    }
});

app.put('/app/productos/:id', async (req, res) => {
    const data = { Descripcion: req.body.Descripcion, precio: req.body.Precio, cantidad: req.body.Cantidad };
    try {
        await conexion.query('UPDATE productos SET ? WHERE id = ?', [data, req.params.id]);
        res.send({ m: "ok" });
    } catch (error) {
        res.status(500).send({ error: "Error al actualizar producto: " + error.message });
    }
});

app.delete('/app/productos/:id', async (req, res) => {
    try {
        await conexion.query('DELETE FROM productos WHERE id = ?', [req.params.id]);
        res.send({ m: "ok" });
    } catch (error) {
        res.status(500).send({ error: "Error al eliminar producto: " + error.message });
    }
});

app.listen(3000, () => console.log('Servidor activo y blindado en el puerto 3000'));