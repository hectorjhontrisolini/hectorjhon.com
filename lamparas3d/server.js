require('dotenv').config();

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { seedProducts } = require('./seed-products');

const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SECRET_KEY;

if (!SECRET_KEY) {
    console.error('❌ ERROR CRÍTICO: Falta la variable de entorno SECRET_KEY.');
    process.exit(1);
}

const isCloudinaryConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowed.includes(file.mimetype)) {
            return cb(new Error('Formato no permitido. Usa JPG, PNG o WebP.'));
        }
        cb(null, true);
    }
});

// Subida directa a Cloudinary sin recomprimir ni convertir archivos ya optimizados
const uploadBufferToCloudinary = (buffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: 'lumina3d/productos',
                resource_type: 'image'
            },
            (error, result) => (error ? reject(error) : resolve(result))
        );
        stream.end(buffer);
    });
};

const app = express();
app.set('trust proxy', 1);

// Redirección 301 de lamparas3d.onrender.com a tienda.hectorjhon.com
app.use((req, res, next) => {
    const host = (req.get('host') || '').split(':')[0];
    if (host === 'lamparas3d.onrender.com') {
        return res.redirect(301, 'https://tienda.hectorjhon.com' + req.originalUrl);
    }
    next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// --- BASE DE DATOS ---
const db = new sqlite3.Database(path.join(__dirname, 'database.sqlite'));

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        role TEXT DEFAULT 'client'
    )`);

db.get(`SELECT COUNT(*) AS count FROM products`, (err, row) => {
    if (err) {
        console.error('❌ Error al verificar productos:', err.message);
        return;
    }
    if (row && row.count === 0) {
        seedProducts(db)
            .then((stats) => {
                console.log(`✅ Seed de productos aplicado: ${stats.inserted} insertados.`);
            })
            .catch((seedErr) => {
                console.error('❌ Error al aplicar seed de productos:', seedErr.message);
            });
    }
});

    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_email TEXT,
        items TEXT,
        total REAL,
        status TEXT DEFAULT 'Pendiente',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // NUEVA TABLA DE PRODUCTOS
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT,
        precio REAL,
        oldPrice REAL,
        descripcion TEXT,
        img TEXT,
        badge TEXT
    )`);

    db.get(`SELECT * FROM users WHERE role = 'admin'`, (err, row) => {
        if (!row) {
            const hash = bcrypt.hashSync('admin123', 10);
            db.run(`INSERT INTO users (email, password, role) VALUES (?, ?, ?)`, ['admin@lumina.com', hash, 'admin']);
            console.log('✅ Admin por defecto creado: admin@lumina.com / admin123');
        }
    });
});

// --- AUTH ---
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Acceso denegado. Inicia sesión.' });
    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token inválido' });
        req.user = user;
        next();
    });
};
const isAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Requiere permisos de administrador' });
    next();
};

const ALLOWED_ORDER_STATUSES = ['Pendiente', 'En impresión', 'Enviado', 'Entregado'];

const parsePositiveInt = (value) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const validateProductPayload = (body) => {
    if (!body || typeof body !== 'object') {
        return { error: 'Datos de producto inválidos.' };
    }

    const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
    const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
    const img = typeof body.img === 'string' ? body.img.trim() : '';
    const precio = Number(body.precio);

    if (!nombre) return { error: 'El nombre del producto es obligatorio.' };
    if (!Number.isFinite(precio) || precio <= 0) return { error: 'El precio debe ser mayor a 0.' };
    if (!descripcion) return { error: 'La descripción es obligatoria.' };
    if (!img) return { error: 'La imagen es obligatoria.' };

    let oldPrice = null;
    if (body.oldPrice !== null && body.oldPrice !== undefined && body.oldPrice !== '') {
        const parsedOldPrice = Number(body.oldPrice);
        if (!Number.isFinite(parsedOldPrice) || parsedOldPrice <= 0) {
            return { error: 'El precio anterior debe ser un número mayor a 0.' };
        }
        oldPrice = parsedOldPrice;
    }

    const badgeRaw = typeof body.badge === 'string' ? body.badge.trim() : '';
    const badge = badgeRaw ? badgeRaw : null;

    return {
        data: { nombre, precio, oldPrice, descripcion, img, badge }
    };
};

// --- RUTAS AUTH ---
app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' });
    try {
        const hash = await bcrypt.hash(password, 10);
        db.run(`INSERT INTO users (email, password, role) VALUES (?, ?, 'client')`, [email, hash], function(err) {
            if (err) return res.status(400).json({ error: 'El correo ya está registrado' });
            res.status(201).json({ message: 'Usuario registrado exitosamente' });
        });
    } catch (e) { res.status(500).json({ error: 'Error en el servidor' }); }
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' });
    db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, user) => {
        if (err) return res.status(500).json({ error: 'Error en el servidor' });
        if (!user) return res.status(400).json({ error: 'Usuario no encontrado' });
        const validPass = await bcrypt.compare(password, user.password);
        if (!validPass) return res.status(400).json({ error: 'Contraseña incorrecta' });
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET_KEY, { expiresIn: '2h' });
        const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
        res.cookie('token', token, { httpOnly: true, secure: isHttps, sameSite: 'lax' });
        res.json({ message: 'Login exitoso', role: user.role });
    });
});

app.post('/api/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Sesión cerrada' });
});

// --- RUTAS PEDIDOS ---
app.get('/api/orders', authenticateToken, isAdmin, (req, res) => {
    db.all(`SELECT * FROM orders ORDER BY created_at DESC`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.put('/api/orders/:id', authenticateToken, isAdmin, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de pedido inválido' });

    const { status } = req.body;
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Estado de pedido inválido' });
    }

    db.run(`UPDATE orders SET status = ? WHERE id = ?`, [status, id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Pedido no encontrado' });
        res.json({ message: 'Estado actualizado' });
    });
});

app.post('/api/orders', (req, res) => {
    const { email, items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'El carrito está vacío o tiene formato inválido' });
    }

    const normalizedRequests = [];
    for (const item of items) {
        const productId = parsePositiveInt(item && item.id);
        const qty = parsePositiveInt(item && item.qty);
        if (!productId || !qty) {
            return res.status(400).json({ error: 'Cada producto del pedido debe tener id y cantidad válidos' });
        }
        normalizedRequests.push({ id: productId, qty });
    }

    const uniqueIds = [...new Set(normalizedRequests.map((item) => item.id))];
    const placeholders = uniqueIds.map(() => '?').join(', ');

    db.all(`SELECT id, nombre, precio, img FROM products WHERE id IN (${placeholders})`, uniqueIds, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        const productsById = new Map(rows.map((row) => [row.id, row]));
        const orderItems = [];
        let calculatedTotal = 0;

        for (const reqItem of normalizedRequests) {
            const product = productsById.get(reqItem.id);
            if (!product) {
                return res.status(400).json({ error: `Producto #${reqItem.id} no encontrado en el catálogo` });
            }
            const unitPrice = Number(product.precio);
            calculatedTotal += unitPrice * reqItem.qty;
            orderItems.push({
                id: product.id,
                nombre: product.nombre,
                precio: unitPrice,
                img: product.img,
                qty: reqItem.qty
            });
        }

        const finalTotal = Number(calculatedTotal.toFixed(2));
        const clientEmail = typeof email === 'string' && email.trim() ? email.trim() : 'Invitado';

        db.run(
            `INSERT INTO orders (client_email, items, total, status) VALUES (?, ?, ?, 'Pendiente')`,
            [clientEmail, JSON.stringify(orderItems), finalTotal],
            function(insertErr) {
                if (insertErr) return res.status(500).json({ error: insertErr.message });
                res.status(201).json({ message: 'Pedido creado', id: this.lastID, total: finalTotal });
            }
        );
    });
});

// --- SUBIDA DE IMÁGENES (CLOUDINARY) ---
app.post('/api/upload', authenticateToken, isAdmin, (req, res) => {
    if (!isCloudinaryConfigured) {
        return res.status(503).json({ error: 'Cloudinary no está configurado en el servidor.' });
    }

    upload.single('image')(req, res, async (uploadErr) => {
        if (uploadErr) {
            return res.status(400).json({ error: uploadErr.message || 'Error al procesar la imagen.' });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'Debes adjuntar un archivo de imagen.' });
        }

        try {
            const result = await uploadBufferToCloudinary(req.file.buffer);
            res.status(201).json({
                url: result.secure_url,
                public_id: result.public_id
            });
        } catch (err) {
            res.status(500).json({ error: 'Error al subir la imagen a Cloudinary.' });
        }
    });
});

// --- RUTAS PRODUCTOS ---

// Obtener todos los productos (Público, para el catálogo)
app.get('/api/products', (req, res) => {
    db.all(`SELECT id, nombre, precio, oldPrice, descripcion, img, badge FROM products ORDER BY id DESC`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Crear producto (Solo Admin)
app.post('/api/products', authenticateToken, isAdmin, (req, res) => {
    const validation = validateProductPayload(req.body);
    if (validation.error) return res.status(400).json({ error: validation.error });

    const { nombre, precio, oldPrice, descripcion, img, badge } = validation.data;
    db.run(
        `INSERT INTO products (nombre, precio, oldPrice, descripcion, img, badge) VALUES (?, ?, ?, ?, ?, ?)`,
        [nombre, precio, oldPrice, descripcion, img, badge],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, nombre, precio, oldPrice, descripcion, img, badge });
        }
    );
});

// Actualizar producto (Solo Admin)
app.put('/api/products/:id', authenticateToken, isAdmin, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de producto inválido' });

    const validation = validateProductPayload(req.body);
    if (validation.error) return res.status(400).json({ error: validation.error });

    const { nombre, precio, oldPrice, descripcion, img, badge } = validation.data;
    db.run(
        `UPDATE products SET nombre = ?, precio = ?, oldPrice = ?, descripcion = ?, img = ?, badge = ? WHERE id = ?`,
        [nombre, precio, oldPrice, descripcion, img, badge, id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: 'Producto no encontrado' });
            res.json({ id, nombre, precio, oldPrice, descripcion, img, badge });
        }
    );
});

// Eliminar producto (Solo Admin)
app.delete('/api/products/:id', authenticateToken, isAdmin, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de producto inválido' });

    db.run(`DELETE FROM products WHERE id = ?`, [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Producto no encontrado' });
        res.json({ message: 'Producto eliminado' });
    });
});

// --- RUTAS DE PÁGINAS ---
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/admin', (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.redirect('/login');
    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err || !user || user.role !== 'admin') {
            return res.redirect('/login');
        }
        res.sendFile(path.join(__dirname, 'public', 'admin.html'));
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});