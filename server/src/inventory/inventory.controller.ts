import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
} from "@nestjs/common";
import { InventoryService } from "./inventory.service";
import { AdminGuard, JwtAuthGuard } from "../auth/auth.guard";

@Controller("api/inventory")
export class InventoryController {
  constructor(private readonly svc: InventoryService) {}

  @Post("update-stock")
  @UseGuards(JwtAuthGuard, AdminGuard)
  async update(@Body() body: { productId: string; newCount: number }) {
    if (
      !body ||
      typeof body.productId !== "string" ||
      body.productId.trim().length === 0
    ) {
      throw new BadRequestException("Valid productId is required");
    }
    if (
      typeof body.newCount !== "number" ||
      !Number.isInteger(body.newCount) ||
      body.newCount < 0
    ) {
      throw new BadRequestException("newCount must be a non-negative integer");
    }
    return this.svc.updateStock(body.productId.trim(), body.newCount);
  }
}
