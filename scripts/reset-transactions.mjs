import { neonConfig, Pool } from '@neondatabase/serverless';
import { randomBytes, scryptSync } from 'node:crypto';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const DATABASE_URL = 'postgresql://neondb_owner:npg_fXrxwqdo3m1C@ep-shy-union-ao86yjeg-pooler.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
const pool = new Pool({ connectionString: DATABASE_URL });

function cuid() { return 'cm' + Date.now().toString(36) + randomBytes(8).toString('hex'); }
function hashPw(p) { const s = randomBytes(16).toString('hex'); return 'scrypt:' + s + ':' + scryptSync(p, s, 64).toString('hex'); }
function oCode() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = 'RQF-'; for (let i = 0; i < 8; i++) r += c[Math.floor(Math.random() * c.length)]; return r; }
function pCode() { return String(Math.floor(Math.random() * 1000000)).padStart(6, '0'); }

async function main() {
  const c = await pool.connect();
  try {
    // ── 1. HAPUS SEMUA TRANSAKSI ──
    console.log('🗑️  Menghapus semua transaksi...');
    const allOrders = await c.query('SELECT id FROM "Order"');
    const ids = allOrders.rows.map(o => o.id);
    if (ids.length > 0) {
      await c.query('DELETE FROM "OrderItem" WHERE "orderId" = ANY($1)', [ids]);
      await c.query('DELETE FROM "Order" WHERE id = ANY($1)', [ids]);
    }
    await c.query('DELETE FROM "WalletTransaction"');
    console.log('   ✓ Semua Order, OrderItem, WalletTransaction dihapus');

    // ── 2. Cari restoran ──
    const bakery = (await c.query("SELECT id FROM \"Restaurant\" WHERE slug = 'agil-wardana-bakery'")).rows[0];
    const ampera = (await c.query("SELECT id FROM \"Restaurant\" WHERE slug = 'ampera-bunda'")).rows[0];
    if (!bakery || !ampera) { console.log('❌ Restoran tidak ditemukan'); return; }
    console.log('🏪 Bakery: ' + bakery.id);
    console.log('🏪 Ampera Bunda: ' + ampera.id);

    // ── 3. Buat/cari customer accounts ──
    async function ensureCustomer(name, email, phone) {
      const existing = await c.query('SELECT id FROM "User" WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        await c.query('UPDATE "User" SET name = $1 WHERE email = $2', [name, email]);
        return existing.rows[0].id;
      }
      const id = cuid();
      await c.query(`INSERT INTO "User" (id,email,"passwordHash",name,phone,role,status,"createdAt","updatedAt") VALUES ($1,$2,$3,$4,$5,'CUSTOMER','ACTIVE',NOW(),NOW())`, [id, email, hashPw('customer123'), name, phone]);
      return id;
    }

    const rizky = await ensureCustomer('Rizky Pratama', 'rizky.pratama@gmail.com', '081234567801');
    const dimas = await ensureCustomer('Dimas Aditya', 'dimas.aditya@gmail.com', '081234567802');
    const fajar = await ensureCustomer('Fajar Ramadhan', 'fajar.ramadhan@gmail.com', '081234567803');
    const elsaRow = (await c.query("SELECT id FROM \"User\" WHERE email = 'elsa.ramayana@gmail.com'")).rows[0];
    if (!elsaRow) { console.log('❌ Elsa Ramayana tidak ditemukan'); return; }
    const elsa = elsaRow.id;

    console.log('👤 Rizky Pratama: ' + rizky);
    console.log('👤 Dimas Aditya: ' + dimas);
    console.log('👤 Fajar Ramadhan: ' + fajar);
    console.log('👤 Elsa Ramayana: ' + elsa);

    // ── 4. Random minutes between 21:00-22:00 (all different) ──
    const mins = [];
    while (mins.length < 4) {
      const m = Math.floor(Math.random() * 55) + 1;
      if (!mins.includes(m)) mins.push(m);
    }
    mins.sort((a, b) => a - b);

    function makeDate(day, month, minute) {
      return new Date(2026, month - 1, day, 21, minute, Math.floor(Math.random() * 59));
    }

    // ── 5. Helper create order ──
    async function createOrder(custId, custName, restoId, restoName, date, items, menuItemId) {
      const oc = oCode();
      const pc = pCode();
      const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
      const serviceFee = 1000;
      const platformFee = Math.round(subtotal * 0.1);
      const total = subtotal + serviceFee;
      const paidAt = new Date(date.getTime() + 3 * 60000);
      const acceptedAt = new Date(paidAt.getTime() + 8 * 60000);
      const preparingAt = new Date(acceptedAt.getTime() + 5 * 60000);
      const readyAt = new Date(preparingAt.getTime() + 10 * 60000);
      const completedAt = new Date(readyAt.getTime() + 12 * 60000);

      const orderId = cuid();
      await c.query(`INSERT INTO "Order" (id,"orderCode","customerId","restaurantId",status,"paymentStatus",subtotal,discount,"serviceFee","taxFee","platformFee",total,"pickupCode","paidAt","acceptedAt","preparingAt","readyAt","completedAt","createdAt","updatedAt") VALUES ($1,$2,$3,$4,'COMPLETED','PAID',$5,0,$6,0,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15)`,
        [orderId, oc, custId, restoId, subtotal, serviceFee, platformFee, total, pc, paidAt, acceptedAt, preparingAt, readyAt, completedAt, date]);

      for (const item of items) {
        await c.query(`INSERT INTO "OrderItem" (id,"orderId","menuItemId","menuNameSnapshot","restaurantSnapshot","priceSnapshot","originalPriceSnapshot",quantity) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [cuid(), orderId, menuItemId || null, item.name, restoName, item.price, item.origPrice, item.qty]);
      }

      const netAmount = subtotal - platformFee;
      await c.query(`INSERT INTO "WalletTransaction" (id,"restaurantId",type,status,amount,"grossAmount","platformFee","netAmount",reference,description,"processedAt","createdAt","updatedAt") VALUES ($1,$2,'ORDER_INCOME','COMPLETED',$3,$4,$5,$6,$7,$8,$9,$9,$9)`,
        [cuid(), restoId, netAmount, subtotal, platformFee, netAmount, oc, 'Order ' + oc + ' dari ' + custName, completedAt]);

      return { oc, total, date };
    }

    console.log('\n📦 Membuat 4 transaksi...');

    // Bakery #1 — 19 Juni, 21:xx — Rizky Pratama
    const o1 = await createOrder(rizky, 'Rizky Pratama', bakery.id, 'agil wardana bakery',
      makeDate(19, 6, mins[0]),
      [{ name: 'Brownies Coklat', price: 8000, origPrice: 12000, qty: 1 }]
    );
    console.log(`   ✓ Bakery #1: ${o1.oc} — 19 Juni 21:${String(mins[0]).padStart(2, '0')} — Rizky Pratama — Rp${o1.total.toLocaleString()}`);

    // Bakery #2 — 19 Juni, 21:xx — Dimas Aditya
    const o2 = await createOrder(dimas, 'Dimas Aditya', bakery.id, 'agil wardana bakery',
      makeDate(19, 6, mins[1]),
      [{ name: 'Roti Sobek Keju', price: 10000, origPrice: 15000, qty: 1 }]
    );
    console.log(`   ✓ Bakery #2: ${o2.oc} — 19 Juni 21:${String(mins[1]).padStart(2, '0')} — Dimas Aditya — Rp${o2.total.toLocaleString()}`);

    // Bakery #3 — 21 Juni, 21:xx — Fajar Ramadhan
    const o3 = await createOrder(fajar, 'Fajar Ramadhan', bakery.id, 'agil wardana bakery',
      makeDate(21, 6, mins[2]),
      [{ name: 'Donat Gula', price: 5000, origPrice: 8000, qty: 2 }]
    );
    console.log(`   ✓ Bakery #3: ${o3.oc} — 21 Juni 21:${String(mins[2]).padStart(2, '0')} — Fajar Ramadhan — Rp${o3.total.toLocaleString()}`);

    // Ampera Bunda #4 — 22 Juni, 21:xx — Elsa Ramayana
    const menuKomplit = (await c.query("SELECT id FROM \"MenuItem\" WHERE slug = 'nasi-remas-komplit'")).rows[0];
    const o4 = await createOrder(elsa, 'Elsa Ramayana', ampera.id, 'Ampera Bunda',
      makeDate(22, 6, mins[3]),
      [{ name: 'Nasi Remas Komplit', price: 10000, origPrice: 15000, qty: 1 }],
      menuKomplit?.id
    );
    console.log(`   ✓ Ampera #4: ${o4.oc} — 22 Juni 21:${String(mins[3]).padStart(2, '0')} — Elsa Ramayana — Rp${o4.total.toLocaleString()}`);

    console.log('\n' + '='.repeat(60));
    console.log('  ✅ SELESAI! Total 4 transaksi dibuat.');
    console.log('='.repeat(60));
    console.log('');

  } finally {
    c.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
