import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { Product } from './interfaces/product.interface.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ReplaceProductDto } from './dto/replace-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

interface ProductRow {
  id: number;
  name: string;
  description: string;
  price_paisa: number;
  stock: number;
}

const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  description: r.description,
  price: r.price_paisa / 100,
  stock: r.stock,
});

const toPaisa = (rupees: number) => Math.round(rupees * 100);

@Injectable()
export class ProductsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      'SELECT * FROM products WHERE is_active ORDER BY id',
    );
    return rows.map(toProduct);
  }

  async findOne(id: number): Promise<Product> {
    const rows = await this.db.query<ProductRow>(
      'SELECT * FROM products WHERE id = $1 AND is_active',
      [id],
    );
    if (!rows[0]) throw new NotFoundException(`Product with id ${id} not found`);
    return toProduct(rows[0]);
  }

  async create(dto: CreateProductDto): Promise<Product> {
    const rows = await this.db.query<ProductRow>(
      `INSERT INTO products (name, description, price_paisa, stock)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [dto.name, dto.description, toPaisa(dto.price), dto.stock],
    );
    return toProduct(rows[0]);
  }

  async createBulk(items: CreateProductDto[]): Promise<Product[]> {
    return this.db.transaction(async (client) => {
      const created: Product[] = [];
      for (const dto of items) {
        const res = await client.query<ProductRow>(
          `INSERT INTO products (name, description, price_paisa, stock)
           VALUES ($1, $2, $3, $4) RETURNING *`,
          [dto.name, dto.description, toPaisa(dto.price), dto.stock],
        );
        created.push(toProduct(res.rows[0]));
      }
      return created; 
    });
  }

  
  async update(id: number, dto: ReplaceProductDto): Promise<Product> {
    const rows = await this.db.query<ProductRow>(
      `UPDATE products SET name = $1, description = $2, price_paisa = $3, stock = $4
       WHERE id = $5 AND is_active RETURNING *`,
      [dto.name, dto.description, toPaisa(dto.price), dto.stock, id],
    );
    if (!rows[0]) throw new NotFoundException(`Product with id ${id} not found`);
    return toProduct(rows[0]);
  }

  async updatePartial(id: number, dto: UpdateProductDto): Promise<Product> {
    
    const columns: Record<string, (v: any) => [string, unknown]> = {
      name: (v) => ['name', v],
      description: (v) => ['description', v],
      price: (v) => ['price_paisa', toPaisa(v)],
      stock: (v) => ['stock', v],
    };

    const sets: string[] = [];
    const values: unknown[] = [];

    for (const [key, build] of Object.entries(columns)) {
      const value = (dto as any)[key];
      if (value === undefined) continue;
      const [column, dbValue] = build(value);
      values.push(dbValue);
      sets.push(`${column} = $${values.length}`);
    }

    if (sets.length === 0) return this.findOne(id); 

    values.push(id);
    const rows = await this.db.query<ProductRow>(
      `UPDATE products SET ${sets.join(', ')}
       WHERE id = $${values.length} AND is_active RETURNING *`,
      values,
    );
    if (!rows[0]) throw new NotFoundException(`Product with id ${id} not found`);
    return toProduct(rows[0]);
  }

  async remove(id: number): Promise<{ message: string }> {
    const rows = await this.db.query(
      'UPDATE products SET is_active = false WHERE id = $1 AND is_active RETURNING id',
      [id],
    );
    if (!rows[0]) throw new NotFoundException(`Product with id ${id} not found`);
    return { message: `Product ${id} deleted successfully` };
  }
}