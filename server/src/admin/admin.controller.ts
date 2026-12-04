import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard, AdminGuard } from "../auth/auth.guard";
import { AppDataSource } from "../data-source";
import { Product } from "../entities/product.entity";
import { Category } from "../entities/category.entity";
import { InventoryService } from "../inventory/inventory.service";

@Controller("admin")
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly inventoryService: InventoryService) {}

  private get productRepo() {
    if (!AppDataSource) throw new Error("DataSource not initialized");
    return AppDataSource.getRepository(Product);
  }

  private get categoryRepo() {
    if (!AppDataSource) throw new Error("DataSource not initialized");
    return AppDataSource.getRepository(Category);
  }

  @Post("products")
  async createProduct(
    @Body()
    body: {
      name: string;
      slug?: string;
      description?: string;
      sku?: string;
      category?: string;
      categoryId?: string;
      price: number;
      originalPrice?: number;
      image?: string;
      stock?: number;
      tags?: string[];
    }
  ) {
    if (!body?.name || typeof body.price !== "number" || body.price < 0) {
      throw new BadRequestException("Valid product name and non-negative price are required");
    }

    let categoryId = body.categoryId;
    if (!categoryId && body.category) {
      const cat = await this.categoryRepo.findOneBy({ slug: body.category });
      if (cat) categoryId = cat.id;
    }
    if (!categoryId) {
      const firstCat = await this.categoryRepo.find({ take: 1 });
      if (!firstCat.length) {
        throw new BadRequestException("No category available for product");
      }
      categoryId = firstCat[0].id;
    }

    const slug =
      body.slug?.trim() ||
      body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const sku =
      body.sku?.trim() ||
      `SKU-${Date.now().toString(36).toUpperCase()}`;

    const product = this.productRepo.create({
      name: body.name.trim(),
      slug,
      description: body.description || "",
      sku,
      category_id: categoryId,
      price: body.price,
      originalPrice: body.originalPrice,
      image: body.image,
      stock: typeof body.stock === "number" && body.stock >= 0 ? Math.floor(body.stock) : 0,
      tags: Array.isArray(body.tags) ? body.tags : [],
      attributes: {},
      active: true,
    });

    return this.productRepo.save(product);
  }

  @Patch("products/:id")
  async updateProduct(
    @Param("id") id: string,
    @Body()
    body: Partial<{
      name: string;
      slug: string;
      description: string;
      price: number;
      originalPrice: number;
      image: string;
      stock: number;
      tags: string[];
      active: boolean;
    }>
  ) {
    const product = await this.productRepo.findOneBy({ id });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    if (body.price !== undefined && (typeof body.price !== "number" || body.price < 0)) {
      throw new BadRequestException("Price must be a non-negative number");
    }
    if (body.stock !== undefined && (!Number.isInteger(body.stock) || body.stock < 0)) {
      throw new BadRequestException("Stock must be a non-negative integer");
    }

    Object.assign(product, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.slug !== undefined ? { slug: body.slug } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.price !== undefined ? { price: body.price } : {}),
      ...(body.originalPrice !== undefined ? { originalPrice: body.originalPrice } : {}),
      ...(body.image !== undefined ? { image: body.image } : {}),
      ...(body.stock !== undefined ? { stock: body.stock } : {}),
      ...(body.tags !== undefined ? { tags: body.tags } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
    });

    return this.productRepo.save(product);
  }

  @Delete("products/:id")
  async deleteProduct(@Param("id") id: string) {
    const product = await this.productRepo.findOneBy({ id });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    await this.productRepo.remove(product);
    return { deleted: true, id };
  }

  @Post("categories")
  async createCategory(
    @Body() body: { name: string; slug?: string; attribute_schema?: any }
  ) {
    if (!body?.name || typeof body.name !== "string") {
      throw new BadRequestException("Category name is required");
    }
    const slug =
      body.slug?.trim() ||
      body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const category = this.categoryRepo.create({
      name: body.name.trim(),
      slug,
      attribute_schema: body.attribute_schema || {},
    });
    return this.categoryRepo.save(category);
  }

  @Patch("categories/:id")
  async updateCategory(
    @Param("id") id: string,
    @Body() body: Partial<{ name: string; slug: string; attribute_schema: any }>
  ) {
    const category = await this.categoryRepo.findOneBy({ id });
    if (!category) {
      throw new NotFoundException("Category not found");
    }
    Object.assign(category, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.slug !== undefined ? { slug: body.slug } : {}),
      ...(body.attribute_schema !== undefined
        ? { attribute_schema: body.attribute_schema }
        : {}),
    });
    return this.categoryRepo.save(category);
  }

  @Delete("categories/:id")
  async deleteCategory(@Param("id") id: string) {
    const category = await this.categoryRepo.findOneBy({ id });
    if (!category) {
      throw new NotFoundException("Category not found");
    }
    await this.categoryRepo.remove(category);
    return { deleted: true, id };
  }

  @Patch("inventory/:productId")
  async updateInventory(
    @Param("productId") productId: string,
    @Body() body: { stock?: number; newCount?: number }
  ) {
    const nextStock =
      typeof body?.stock === "number" ? body.stock : body?.newCount;
    if (
      typeof nextStock !== "number" ||
      !Number.isInteger(nextStock) ||
      nextStock < 0
    ) {
      throw new BadRequestException("stock must be a non-negative integer");
    }
    return this.inventoryService.updateStock(productId, nextStock);
  }

  @Get("inventory/report")
  async getInventoryReport() {
    const products = await this.productRepo.find();
    const totalProducts = products.length;
    const lowStockCount = products.filter((p) => (p.stock || 0) > 0 && (p.stock || 0) < 25).length;
    const outOfStockCount = products.filter((p) => (p.stock || 0) === 0).length;
    const totalStockUnits = products.reduce((sum, p) => sum + (p.stock || 0), 0);
    const totalInventoryValue = Number(
      products
        .reduce((sum, p) => sum + Number(p.price || 0) * (p.stock || 0), 0)
        .toFixed(2)
    );

    return {
      totalProducts,
      lowStockCount,
      outOfStockCount,
      totalStockUnits,
      totalInventoryValue,
      products,
    };
  }
}
