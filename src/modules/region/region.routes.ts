import express from "express";
import { validate } from "../../middlewares/validate.js";
import {
  createRegion,
  getRegions,
  getRegion,
  updateRegion,
  deleteRegion,
  addProductPrice,
} from "./region.controller.js";
import {
  createRegionValidation,
  updateRegionValidation,
  addProductPriceValidation,
} from "./region.validation.js";
import { allowedTo, protectedRoutes } from "../auth/auth.controller.js";

const regionRouter = express.Router();

// Retrieve regions (Public/Storefront endpoints)
regionRouter.get("/", getRegions);
regionRouter.get("/:id", getRegion);

// Admin-only operations for creating, updating, and pricing
regionRouter.use(protectedRoutes, allowedTo("admin"));

regionRouter.post("/", validate(createRegionValidation), createRegion);
regionRouter.put("/:id", validate(updateRegionValidation), updateRegion);
regionRouter.delete("/:id", deleteRegion);
regionRouter.post("/:id/prices", validate(addProductPriceValidation), addProductPrice);

export default regionRouter;
