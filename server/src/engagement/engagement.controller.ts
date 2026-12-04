import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { EngagementService } from "./engagement.service";
import {
  AdminGuard,
  AuthenticatedRequest,
  JwtAuthGuard,
} from "../auth/auth.guard";

@Controller("api/engagement")
export class EngagementController {
  constructor(private readonly svc: EngagementService) {}

  @Post("wishlist")
  @UseGuards(JwtAuthGuard)
  async wishlist(
    @Req() req: AuthenticatedRequest,
    @Body() body: { productId: string }
  ) {
    if (!body?.productId || typeof body.productId !== "string") {
      throw new BadRequestException("productId is required");
    }
    return this.svc.toggleWishlist(req.user!.sub, body.productId);
  }

  @Post("reaction")
  @UseGuards(JwtAuthGuard)
  async reaction(
    @Req() req: AuthenticatedRequest,
    @Body() body: { productId: string; reaction: string }
  ) {
    if (
      !body?.productId ||
      typeof body.productId !== "string" ||
      !body?.reaction ||
      typeof body.reaction !== "string"
    ) {
      throw new BadRequestException("productId and reaction are required");
    }
    return this.svc.addReaction(req.user!.sub, body.productId, body.reaction);
  }

  @Post("comments")
  @UseGuards(JwtAuthGuard)
  async comment(
    @Req() req: AuthenticatedRequest,
    @Body() body: { productId: string; text: string }
  ) {
    if (
      !body?.productId ||
      typeof body.productId !== "string" ||
      !body?.text ||
      typeof body.text !== "string"
    ) {
      throw new BadRequestException("productId and text are required");
    }
    return this.svc.addComment(req.user!.sub, body.productId, body.text);
  }

  @Get("comments")
  async getComments(@Query("productId") productId: string) {
    if (!productId || typeof productId !== "string") {
      throw new BadRequestException("productId query parameter is required");
    }
    return this.svc.getComments(productId);
  }

  @Get("stock-requests")
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getStockRequests(@Query("productId") productId: string) {
    if (!productId || typeof productId !== "string") {
      throw new BadRequestException("productId query parameter is required");
    }
    return this.svc.getStockRequests(productId);
  }

  @Post("stock-requests")
  @UseGuards(JwtAuthGuard)
  async stockRequest(
    @Req() req: AuthenticatedRequest,
    @Body() body: { email?: string; productId: string }
  ) {
    if (!body?.productId || typeof body.productId !== "string") {
      throw new BadRequestException("productId is required");
    }
    return this.svc.requestStock({
      userId: req.user!.sub,
      email: body.email || req.user!.email,
      productId: body.productId,
    });
  }
}
