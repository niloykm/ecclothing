import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getProductBySlug } from "@/modules/catalog/actions.server";
import { PriceDisplay } from "@/components/ui/price-display";
import { StockBadge } from "@/components/ui/stock-badge";
import { ProductRating } from "@/components/ui/product-rating";
import { AddToCartButton } from "@/modules/cart/components/add-to-cart-button";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getProductBySlug(slug);
  const product = result?.data;

  if (!product) {
    notFound();
  }

  return (
    <div className="flex-1 bg-background">
      <div className="container mx-auto px-4 py-8">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Catalog
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
          <div className="relative w-full aspect-square rounded-xl border border-border bg-muted overflow-hidden">
            <Image
              src={
                product.image ||
                "/placeholder.svg?height=600&width=600&query=product"
              }
              alt={product.name}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                {product.category}
              </span>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
                {product.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {product.rating !== undefined && (
                <ProductRating
                  rating={product.rating}
                  reviewCount={product.reviewCount}
                  size="md"
                />
              )}
              <StockBadge
                inStock={product.inStock}
                count={product.stock}
                variant="default"
              />
            </div>

            <PriceDisplay
              price={product.price}
              originalPrice={product.originalPrice}
            />

            <p className="text-muted-foreground leading-relaxed">
              {product.description}
            </p>

            {Array.isArray(product.tags) && product.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-md bg-muted text-muted-foreground text-xs font-medium capitalize"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-border max-w-sm">
              <AddToCartButton product={product} size="lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
