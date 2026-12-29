import { Router } from "express";
import authMiddleware from "../../middleware/auth";
import { usersController } from "./users.controller";

const router = Router();

router.get("/", authMiddleware("admin"), usersController.getAllUsers);
router.put(
    "/:userId",
    authMiddleware("admin", "customer"),
    usersController.updateUser
);
router.delete("/:userId", authMiddleware("admin"), usersController.deleteUser);

export const usersRoute = router;
