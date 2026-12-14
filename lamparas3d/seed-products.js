const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const INITIAL_PRODUCTS = [
    {
        nombre: 'Luna Lumina',
        precio: 139.00,
        oldPrice: 240.00,
        badge: 'Edición Limitada',
        descripcion: 'Lámpara de mesa con diseño lunar en 3D, ideal para crear un ambiente relajante en tu hogar.',
        img: 'img/productos/Lamp_001_Luna/Lamp_Luna_Mediano_16.webp'
    },
    {
        nombre: 'Tubo Cocos',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Top ventas',
        descripcion: 'Lámpara tubular con patrones inspirados en cocos, ideal para espacios tropicales.',
        img: 'img/productos/Lamp_002_Tubular_Cocos/Lamp_Tubular_Cocos_15.webp'
    },
    {
        nombre: 'Rayas Elegantes',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara cuadrada con diseño rayado y torcido, perfecta para espacios modernos.',
        img: 'img/productos/Lamp_003_Cuadrada_Rayada_Torcida/Lamp_Tubular_Rayada_Torcida_14.webp'
    },
    {
        nombre: 'Tubo Tornillo',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con diseño rayado y efecto tornillo, ideal para espacios industriales.',
        img: 'img/productos/Lamp_004_Tubular_Rayada_Tornillo/Lamp_Tubular_Rayada_Tornillo_14.webp'
    },
    {
        nombre: 'Tubo Aleatorio',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con patrones aleatorios, ideal para espacios creativos.',
        img: 'img/productos/Lamp_005_Tubular_Aleatorio/Lamp_Tubular_Aleatorio_12.webp'
    },
    {
        nombre: 'Tubo Rayas Torcidas',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con diseño rayado y torcido, ideal para espacios modernos.',
        img: 'img/productos/Lamp_006_Tubular_Rayada_Torcida/Lamp_Rayada_Torcida_14b.webp'
    },
    {
        nombre: 'Canasta Lumina',
        precio: 109.00,
        oldPrice: 190.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara de mesa con diseño de canasta, ideal para espacios acogedores.',
        img: 'img/productos/Lamp_010_Canasta/Lamp_Canasta_A_15.webp'
    },
    {
        nombre: 'Huevo Lumina',
        precio: 109.00,
        oldPrice: 220.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara con diseño de huevo y patrones aleatorios, ideal para espacios creativos.',
        img: 'img/productos/Lamp_011_Huevo_Aleatorio/Lamp_Huevo_Aleatorio_13a.webp'
    },
    {
        nombre: 'Rostro Lumina',
        precio: 149.00,
        oldPrice: 220.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara con diseño de rostro fragmentado, ideal para espacios artísticos.',
        img: 'img/productos/Lamp_020_Rostro_Fragmentado/lamp_Rostro_Fragmentado_16.webp'
    }
];

function runQuery(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve(this);
        });
    });
}

function getOne(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) return reject(err);
            resolve(row);
        });
    });
}

async function seedProducts(db) {
    await runQuery(
        db,
        `CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT,
            precio REAL,
            oldPrice REAL,
            descripcion TEXT,
            img TEXT,
            badge TEXT
        )`
    );

    let inserted = 0;
    let updated = 0;

    for (const item of INITIAL_PRODUCTS) {
        const existing = await getOne(
            db,
            `SELECT id FROM products WHERE img = ? OR nombre = ? LIMIT 1`,
            [item.img, item.nombre]
        );

        if (existing) {
            await runQuery(
                db,
                `UPDATE products
                 SET nombre = ?, precio = ?, oldPrice = ?, descripcion = ?, img = ?, badge = ?
                 WHERE id = ?`,
                [item.nombre, item.precio, item.oldPrice, item.descripcion, item.img, item.badge, existing.id]
            );
            updated += 1;
        } else {
            await runQuery(
                db,
                `INSERT INTO products (nombre, precio, oldPrice, descripcion, img, badge)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [item.nombre, item.precio, item.oldPrice, item.descripcion, item.img, item.badge]
            );
            inserted += 1;
        }
    }

    return { inserted, updated, totalCatalog: INITIAL_PRODUCTS.length };
}

if (require.main === module) {
    const dbPath = path.join(__dirname, 'database.sqlite');
    const db = new sqlite3.Database(dbPath);

    seedProducts(db)
        .then((stats) => {
            console.log(`Seed completado: ${stats.inserted} insertados, ${stats.updated} actualizados (total catálogo: ${stats.totalCatalog}).`);
        })
        .catch((err) => {
            console.error('Error al poblar products:', err);
            process.exitCode = 1;
        })
        .finally(() => {
            db.close();
        });
}

module.exports = { INITIAL_PRODUCTS, seedProducts };
