import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { Order, OrderStatus } from './interfaces/order.interface.js';

interface OrderRow {
  id: number;
  user_id: number;
  status: OrderStatus;
  total_paisa: number;
  txn_ref: string | null;
  created_at: Date;
}

interface ItemRow {
  order_id: number;
  product_id: number;
  quantity: number;
  unit_price_paisa: number;
}

const toOrder = (o: OrderRow, items: ItemRow[]): Order => ({
  id: o.id,
  userId: o.user_id,
  status: o.status,
  amount: o.total_paisa / 100,
  txnRef: o.txn_ref,
  createdAt: o.created_at,
  items: items
    .filter((i) => i.order_id === o.id)
    .map((i) => ({
      productId: i.product_id,
      quantity: i.quantity,
      price: i.unit_price_paisa / 100,
    })),
});

@Injectable()
export class OrdersService {
  constructor(private readonly db: DatabaseService) {}

  async create(userId: number, dto: CreateOrderDto): Promise<Order> {
    
    const wanted = new Map<number, number>();
    for (const i of dto.items) {
      wanted.set(i.productId, (wanted.get(i.productId) ?? 0) + i.quantity);
    }

    const orderId = await this.db.transaction(async (client) => {
      let total = 0;
      const lines: { productId: number; quantity: number; price: number }[] = [];

     
      for (const productId of [...wanted.keys()].sort((a, b) => a - b)) {
        const quantity = wanted.get(productId)!;

       
        const res = await client.query<{ price_paisa: number }>(
          `UPDATE products SET stock = stock - $1
           WHERE id = $2 AND is_active AND stock >= $1
           RETURNING price_paisa`,
          [quantity, productId],
        );

        if (res.rowCount === 0) {
          const exists = await client.query(
            'SELECT stock FROM products WHERE id = $1 AND is_active',
            [productId],
          );
          if (exists.rowCount === 0) {
            throw new NotFoundException(`Product ${productId} not found`);
          }
          throw new BadRequestException(
            `Not enough stock for product ${productId} (available: ${exists.rows[0].stock})`,
          );
        }

        const price = res.rows[0].price_paisa;
        total += price * quantity;
        lines.push({ productId, quantity, price });
      }

      const order = await client.query<{ id: number }>(
        `INSERT INTO orders (user_id, status, total_paisa)
         VALUES ($1, 'PENDING', $2) RETURNING id`,
        [userId, total],
      );
      const id = order.rows[0].id;

      for (const l of lines) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price_paisa)
           VALUES ($1, $2, $3, $4)`,
          [id, l.productId, l.quantity, l.price],
        );
      }

      return id; 
    });

    return this.findOne(orderId);
  }

  async findOne(id: number): Promise<Order> {
    const orders = await this.db.query<OrderRow>('SELECT * FROM orders WHERE id = $1', [id]);
    if (!orders[0]) throw new NotFoundException(`Order ${id} not found`);
    const items = await this.db.query<ItemRow>(
      'SELECT * FROM order_items WHERE order_id = $1',
      [id],
    );
    return toOrder(orders[0], items);
  }

  async findAllForUser(userId: number): Promise<Order[]> {
    const orders = await this.db.query<OrderRow>(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC',
      [userId],
    );
    if (orders.length === 0) return [];
    const items = await this.db.query<ItemRow>(
      'SELECT * FROM order_items WHERE order_id = ANY($1::int[])',
      [orders.map((o) => o.id)],
    );
    return orders.map((o) => toOrder(o, items));
  }

  async setTxnRef(id: number, txnRef: string): Promise<void> {
    await this.db.query('UPDATE orders SET txn_ref = $1 WHERE id = $2', [txnRef, id]);
  }


  async markPaid(id: number): Promise<boolean> {
    const rows = await this.db.query(
      `UPDATE orders SET status = 'PAID' WHERE id = $1 AND status = 'PENDING' RETURNING id`,
      [id],
    );
    return rows.length > 0;
  }

  async markFailed(id: number): Promise<boolean> {
    return this.db.transaction(async (client) => {
      const res = await client.query(
        `UPDATE orders SET status = 'FAILED' WHERE id = $1 AND status = 'PENDING' RETURNING id`,
        [id],
      );
      if (res.rowCount === 0) return false;
      await client.query(
        `UPDATE products p SET stock = p.stock + oi.quantity
         FROM order_items oi WHERE oi.order_id = $1 AND oi.product_id = p.id`,
        [id],
      );
      return true;
    });
  }
}