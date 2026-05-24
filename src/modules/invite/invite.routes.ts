import express from "express";
import { validate } from "../../middlewares/validate.js";
import { createInvite, acceptInvite, listInvites, revokeInvite } from "./invite.controller.js";
import { createInviteValidation, acceptInviteValidation, deleteInviteValidation } from "./invite.validation.js";
import { allowedTo, protectedRoutes } from "../auth/auth.controller.js";

const inviteRouter = express.Router();

// Public route for onboarding/accepting an invitation
inviteRouter.post("/accept", validate(acceptInviteValidation), acceptInvite);

// Administrative routes restricted to ADMIN role
inviteRouter.use(protectedRoutes, allowedTo("admin"));

inviteRouter
  .route("/")
  .post(validate(createInviteValidation), createInvite)
  .get(listInvites);

inviteRouter
  .route("/:id")
  .delete(validate(deleteInviteValidation), revokeInvite);

export default inviteRouter;
