import express, { Request, Response } from "express";
import { dbConnection } from "./Database/dbConnection.js";
import { bootstrap } from "./src/bootstrap.js";
import dotenv from "dotenv";
import morgan from "morgan";
import cors from 'cors';
import { createOnlineOrder } from "./src/modules/order/order.controller.js";
import { apiLimiter } from "./src/middlewares/rateLimiter.js";
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import { logger } from "./src/config/logger.js";
import { specs, swaggerUi } from "./src/config/swagger.js";

dotenv.config();
const app = express();
app.use(cors());

const port = process.env.PORT || 3000;

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

app.post('/webhook', express.raw({type: 'application/json'}), createOnlineOrder);
app.use(express.json({ limit: '10mb' }));
app.use(helmet());
app.use(mongoSanitize());
app.use(morgan("dev"));
app.use(express.static("uploads"));
app.use('/api/', apiLimiter);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

bootstrap(app);
dbConnection();

app.listen(port, (error?: Error) => {
  if (error) {
    logger.error(`Failed to start server: ${error.message}`);
    throw error;
  }
  logger.info(`Server started on port ${port}`);
  console.log(`Example app listening on port ${port}!`);
});
