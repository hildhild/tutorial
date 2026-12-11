import { Router } from "express";
import { expensesController as c } from "./expenses.controller.js";

export const expensesRouter = Router();

expensesRouter.get("/", c.list);
expensesRouter.post("/", c.create);
expensesRouter.get("/:id", c.get);
expensesRouter.put("/:id", c.update);
expensesRouter.delete("/:id", c.remove);
