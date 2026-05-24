
# E-Commerce Backend

A production-grade e-commerce backend built with Node.js, Express, TypeScript, and PostgreSQL (via Prisma). Provides a RESTful API for user authentication, product management, shopping cart, orders, payments (Stripe), reviews, wishlists, coupons, and more.

## Features

- **User Authentication & Authorization** — JWT-based sign-up/sign-in with role-based access control (customer/admin)
- **Product Management** — Full CRUD for products, categories, brands, and subcategories
- **Shopping Cart** — Persistent cart with add, update, and remove capabilities
- **Order Processing** — Cash orders and Stripe checkout sessions with a streamlined workflow
- **Payments** — Stripe integration for payment processing
- **Discounts & Coupons** — Dynamic coupon creation and discount application
- **Reviews & Ratings** — User-generated reviews and ratings for products
- **Wishlist** — Per-user wishlist management
- **Caching** — Redis-backed caching for improved performance (recommended for production)
- **File Uploads** — Multer-based image upload support
- **Email Notifications** — Nodemailer integration via SMTP
- **API Documentation** — Swagger/OpenAPI docs built in
- **Security** — Helmet, rate limiting, input sanitization, CORS, XSS protection

## Tech Stack

| Category       | Technology                                      |
|----------------|-------------------------------------------------|
| Runtime        | Node.js >= 18.12.0                              |
| Language       | TypeScript 6                                    |
| Framework      | Express 5                                       |
| Database       | PostgreSQL (via Prisma 7 with driver adapters)  |
| Caching        | Redis (strongly recommended for production)    |
| Payments       | Stripe                                          |
| Auth           | JWT (jsonwebtoken + bcrypt)                     |
| Validation     | Joi                                             |
| Email          | Nodemailer (SMTP)                               |
| File Storage   | Multer (local `uploads/` directory)             |
| Logging        | Winston                                         |
| Testing        | Jest + Supertest                                |

## Prerequisites

- **Node.js** >= 18.12.0
- **npm** (comes with Node)
- **PostgreSQL** — running locally or remotely
- **Redis** — **strongly recommended** for production e-commerce. Caching product listings, categories, and frequently queried data significantly reduces database load and improves response times under traffic. Without Redis, every request hits PostgreSQL directly.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
cp .env.example .env
# Edit .env with your PostgreSQL, Stripe, Supabase, and SMTP credentials

# 3. Generate Prisma client and run migrations
npx prisma generate
npx prisma migrate dev

# 4. Start development server
npm run dev
```

## Environment Variables

See `.env.example` for all required variables. Key groups:

| Group       | Variables                                         | Required |
|-------------|---------------------------------------------------|----------|
| Server      | `NODE_ENV`, `PORT`, `BASE_URL`                    | Yes      |
| Database    | `DATABASE_URL` (PostgreSQL connection string)     | Yes      |
| JWT         | `JWT_SECRET`, `JWT_REFRESH_SECRET`, expirations   | Yes      |
| Stripe      | `STRIPE_SECRET_KEY`, `WEBHOOK_SECRET`, URLs       | Yes      |
| Email       | `EMAIL_HOST`, `PORT`, `USER`, `PASSWORD`, `FROM`  | No       |
| Redis       | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`      | No       |
| Supabase    | `SUPABASE_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`    | Yes      |

## Scripts

| Command                | Description                          |
|------------------------|--------------------------------------|
| `npm run dev`          | Start dev server with hot reload     |
| `npm run build`        | Compile TypeScript to `dist/`        |
| `npm start`            | Run compiled production server       |
| `npm test`             | Run tests with coverage              |
| `npm run typecheck`    | TypeScript type checking             |
| `npm run lint`         | Lint all `.ts` files                 |
| `npm run prisma:migrate` | Run database migrations           |
| `npm run format`       | Format code with Prettier            |

## API Endpoints

### Authentication
- `POST /signup` — Register a new user
- `POST /signin` — Login

### Products
- `GET /product` — List all products
- `POST /product` — Add a new product (admin)
- `GET /product/:id` — Get product details
- `PUT /product/:id` — Update a product (admin)
- `DELETE /product/:id` — Delete a product (admin)

### Cart
- `GET /cart` — Get current user's cart
- `POST /cart` — Add item to cart
- `PUT /cart/:id` — Update item quantity
- `DELETE /cart/:id` — Remove item from cart
- `POST /cart/apply-coupon` — Apply coupon to cart

### Orders
- `POST /order/:id` — Create a cash order
- `GET /order` — Get order details
- `POST /order/checkOut/:id` — Create Stripe checkout session
- `GET /order/all` — List all orders (admin)

### Categories, Brands, Subcategories
- `GET|POST /category` — List or create categories
- `GET|POST /brand` — List or create brands
- `GET|POST /subcategory` — List or create subcategories

### Reviews
- `GET /review` — List all reviews
- `POST /review` — Add a review
- `PUT /review/:id` — Update a review
- `DELETE /review/:id` — Delete a review

### Coupons
- `GET|POST /coupon` — List or create coupons
- `GET|PUT|DELETE /coupon/:id` — Get, update, or delete a coupon

### Users
- `GET /user` — List users (admin)
- `POST /user` — Create a user
- `PUT /user/:id` — Update a user
- `DELETE /user/:id` — Delete a user

### Wishlist & Addresses
- `GET|PATCH|DELETE /wishlist` — Manage wishlist
- `GET|PATCH|DELETE /address` — Manage addresses

## Project Structure

```
├── Database/          # Database connection config
├── prisma/            # Prisma schema and migrations
├── src/               # Application source code
├── tests/             # Jest test suite
├── multer/            # File upload configuration
├── uploads/           # Uploaded files
├── index.ts           # Entry point
└── tsconfig.json      # TypeScript configuration
```

## API Endpoints

### Authentication
- POST `/signup`: Register a new user.
- POST `/signin`: Login for existing users.

### Address Management
- PATCH `/address`: Update an address for a user.
- DELETE `/address`: Remove an address for a user.
- GET `/address`: Retrieve all addresses for a user.

### Brand Management
- POST `/brand`: Add a new brand (admin).
- GET `/brand`: List all brands.
- PUT `/brand/:id`: Update a brand (admin).
- DELETE `/brand/:id`: Delete a brand (admin).

### Cart Management
- POST `/cart`: Add a product to the cart.
- GET `/cart`: Get the user's cart.
- POST `/cart/apply-coupon`: Apply a coupon to the cart.
- DELETE `/cart/:id`: Remove a product from the cart.
- PUT `/cart/:id`: Update product quantity in the cart.

### Category Management
- POST `/category`: Add a new category (admin).
- GET `/category`: List all categories.
- PUT `/category/:id`: Update a category (admin).
- DELETE `/category/:id`: Delete a category (admin).

### Coupon Management
- POST `/coupon`: Create a new coupon (admin/user).
- GET `/coupon`: List all coupons.
- PUT `/coupon/:id`: Update a coupon (admin/user).
- DELETE `/coupon/:id`: Delete a coupon (admin/user).
- GET `/coupon/:id`: Retrieve a specific coupon.

### Order Management
- POST `/order/:id`: Create a cash order (user).
- GET `/order`: Get a specific order (user).
- POST `/order/checkOut/:id`: Create a checkout session (user).
- GET `/order/all`: List all orders.

### Product Management
- POST `/product`: Add a new product (admin/user).
- GET `/product`: List all products.
- PUT `/product/:id`: Update a product (admin).
- DELETE `/product/:id`: Delete a product (admin).
- GET `/product/:id`: Retrieve a specific product.

### Review Management
- POST `/review`: Add a new review (user).
- GET `/review`: List all reviews.
- PUT `/review/:id`: Update a review (user).
- DELETE `/review/:id`: Delete a review (admin/user).

### Subcategory Management
- POST `/subcategory`: Add a new subcategory (admin/user).
- GET `/subcategory`: List all subcategories.
- PUT `/subcategory/:id`: Update a subcategory (admin/user).
- DELETE `/subcategory/:id`: Delete a subcategory (admin/user).

### User Management
- POST `/user`: Add a new user.
- GET `/user`: List all users.
- PUT `/user/:id`: Update a user.
- DELETE `/user/:id`: Delete a user.
- PATCH `/user/:id`: Change a user's password.

### Wishlist Management
- PATCH `/wishlist`: Add to wishlist (user).
- DELETE `/wishlist`: Remove from wishlist (user).
- GET `/wishlist`: Get all items in a user's wishlist.

## Contributing

Contributions are welcome! Please fork the repository and open a pull request with your features or fixes.

## Licensing

This project is licensed under the ISC License. See the LICENSE file for details.

## Contact

Questions or feedback? Contact me at abdelrahmanabdelkader2002@gmail.com
