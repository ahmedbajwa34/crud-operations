import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(private readonly db: DatabaseService) {
    this.logger.log('ReportsService instantiated (lazy loaded)');
  }

  async salesSummary(days = 30) {
    const [totals] = await this.db.query(
      `SELECT COUNT(o.id)::int AS orders,
              COALESCE(SUM(o.total_paisa), 0)::bigint / 100.0 AS revenue
       FROM orders o
       WHERE o.status IN ('PAID','FULFILLED')
         AND o.created_at >= now() - make_interval(days => $1)`,
      [days],
    );

    const topProducts = await this.db.query(
      `SELECT p.id, p.name, SUM(oi.quantity)::int AS units_sold,
              SUM(oi.quantity * oi.unit_price_paisa)::bigint / 100.0 AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.status IN ('PAID','FULFILLED')
         AND o.created_at >= now() - make_interval(days => $1)
       GROUP BY p.id, p.name
       ORDER BY units_sold DESC
       LIMIT 5`,
      [days],
    );

    const lowStock = await this.db.query(
      'SELECT id, name, stock FROM products WHERE is_active AND stock < 5 ORDER BY stock',
    );

    return { periodDays: days, ...totals, topProducts, lowStock };
  }
}