export type OrderStatus = 'PENDING' | 'PAID' | 'FULFILLED' | 'CANCELLED' | 'FAILED';

export interface OrderItem {
  productId: number;
  quantity: number;
  price: number; 
}

export interface Order {
  id: number;
  userId: number;
  status: OrderStatus;
  amount: number; // rupees
  txnRef: string | null;
  createdAt: Date;
  items: OrderItem[];
}