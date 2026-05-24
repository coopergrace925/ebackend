# Migration Blueprint: Transitioning to decoupled Modular Microservices

This architectural guide outlines the post-launch strategy to decouple the `ebackend` system into a highly scalable, distributed microservices architecture, adopting the core principles of Medusa v2.

---

## 1. Architectural Strategy: Strangler-Fig Pattern

We will **not** rewrite the entire application at once. Instead, we will apply the **Strangler-Fig Pattern**, progressively extracting logical modules into microservices while keeping the core monolith running.

```
                   +----------------------------------+
                   |          API Gateway             |
                   +----------------------------------+
                                    |
                 +------------------+------------------+
                 |                                     |
                 v                                     v
   +---------------------------+         +---------------------------+
   |  Monolith (Remaining)     |         |  Extracted Microservice   |
   |  - Auth, Promotion        |         |  - Product/Pricing Engine |
   +---------------------------+         +---------------------------+
```

---

## 2. Phase 1: Establish Strict Module Boundaries

Before extracting files into different repositories, we must enforce logical separation in the existing monolith.

### The "No Cross-Join" Rule
Currently, Prisma allows joins across any table in the schema:
```typescript
// AVOID: Tight coupling between Cart and Product schemas
const cart = await prisma.cart.findUnique({
  where: { id: cartId },
  include: {
    items: {
      include: {
        product: true // Cross-boundary database join
      }
    }
  }
});
```

**Refactored Pattern:**
Query database entities within their own modules. Fetch external properties via service boundaries:
```typescript
// PREFERRED: Querying Cart and fetching product data via Service Interface
const cart = await prisma.cart.findUnique({
  where: { id: cartId },
  include: { items: true }
});

const productIds = cart.items.map(item => item.productId);
// Fetch via ProductService (which can eventually wrap a REST/gRPC network call)
const products = await ProductService.getProductsByIds(productIds);
```

---

## 3. Phase 2: Distributed Event Broker (Decoupling Side Effects)

Currently, `ebackend` uses a local `EventEmitter` that runs inside a single Node.js process memory space:

```typescript
// src/utils/eventBus.ts (Current)
import { EventEmitter } from "events";
export const eventBus = new EventEmitter();
```

To run services in separate processes (or separate servers), we must replace the local event bus with a distributed broker like **Redis Pub/Sub** or **RabbitMQ**.

### Event Bus Transition Example (Redis-based)

```typescript
// src/utils/distributedEventBus.ts
import Redis from "ioredis";

const pub = new Redis(process.env.REDIS_URL || "redis://localhost:6379");
const sub = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

export const eventBus = {
  emit: async (event: string, data: any) => {
    await pub.publish(event, JSON.stringify(data));
  },
  subscribe: (event: string, callback: (data: any) => void) => {
    sub.subscribe(event);
    sub.on("message", (channel, message) => {
      if (channel === event) {
        callback(JSON.parse(message));
      }
    });
  }
};
```

---

## 4. Phase 3: Database-per-Service (Data Decoupling)

Each microservice must own its schema. No service can directly query or write to another service's tables.

```
       +-----------------+               +-----------------+
       |  Order Service  |               | Catalog Service |
       +-----------------+               +-----------------+
                |                                 |
                v                                 v
       +-----------------+               +-----------------+
       |    Orders DB    |               |   Catalog DB    |
       +-----------------+               +-----------------+
```

### Prisma Schema Decomposition Example

**Catalog Service (`schema.prisma`):**
```prisma
datasource db {
  provider = "postgresql"
  url      = env("CATALOG_DATABASE_URL")
}

model Product {
  id          String         @id @default(uuid())
  title       String
  description String
  price       Float
  quantity    Int
  prices      ProductPrice[]
}

model ProductPrice {
  id        String   @id @default(uuid())
  productId String
  product   Product  @relation(fields: [productId], references: [id])
  regionId  String
  amount    Float
}
```

**Order Service (`schema.prisma`):**
```prisma
datasource db {
  provider = "postgresql"
  url      = env("ORDER_DATABASE_URL")
}

model Order {
  id              String      @id @default(uuid())
  userId          String
  totalOrderPrice Float
  isPaid          Boolean     @default(false)
  items           OrderItem[]
}

model OrderItem {
  id        String   @id @default(uuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id])
  productId String   // Referenced as String; catalog details are fetched via API call
  quantity  Int
  price     Float
}
```

---

## 5. Phase 4: Gateway and Network Communication

We will introduce an **API Gateway** (e.g., Kong, Express Gateway, or Nginx) to hide microservice endpoints from the client.

```
Client ---> API Gateway (:80) ---> /api/v1/auth    ---> Auth Service (:3001)
                             ---> /api/v1/products ---> Catalog Service (:3002)
                             ---> /api/v1/orders   ---> Order Service (:3003)
```

### Communication Protocols
1. **Asynchronous (Event-Driven)**: Use the Distributed Event Bus for eventual consistency (e.g., updating metrics, sending emails, processing analytics).
2. **Synchronous (Request-Reply)**: Use **gRPC** (preferred for performance) or internal **HTTP/REST** calls for real-time reads (e.g., Order Service verifying product price or stock count before creation).

---

## 6. Phase 5: Distributed Saga Compensation Pattern

Because we no longer have `prisma.$transaction` across database boundaries, we orchestrate complex distributed workflows using the **Saga Pattern**.

```
[Customer Checkout] ---> (1) Charge Stripe Card
                             | (Success)
                             v
                        (2) Create Order (Order Service)
                             | (Stock-out/Failure)
                             v
                        (3) Saga Orchestrator triggers Compensating Action
                             |
                             +---> [Stripe Refund API]
                             +---> [Release Coupon Reservation]
```

### Saga Orchestrator Logic:
```typescript
class OrderCreationSaga {
  async execute(cartId: string, paymentIntentId: string) {
    let orderCreated = false;
    try {
      // Step 1: Request Catalog Service to reserve inventory
      const stockReserved = await CatalogService.reserveStock(cartId);
      if (!stockReserved) throw new Error("INVENTORY_OUT_OF_STOCK");

      // Step 2: Create local order record
      const order = await OrderService.createOrderRecord(cartId);
      orderCreated = true;

      // Step 3: Complete payment status
      await PaymentService.capturePayment(paymentIntentId);
      
    } catch (error) {
      console.error("Distributed transaction failed. Compensation saga triggered:", error.message);
      
      // Compensating actions (Rollback steps)
      if (orderCreated) {
        await OrderService.deleteOrderRecord(cartId);
      }
      await CatalogService.releaseStock(cartId);
      await PaymentService.refundPayment(paymentIntentId);
      
      throw error;
    }
  }
}
```
