import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Package, Layers, BarChart3, ShieldCheck, AlertTriangle } from "lucide-react";
import { getProducts, getCategories } from "@/modules/catalog/actions.server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Dashboard - Velora",
  description: "Manage products, inventory, and store settings",
};

export default async function AdminDashboard() {
  const [productsResult, categoriesResult] = await Promise.all([
    getProducts({ limit: 100 }),
    getCategories(),
  ]);

  const products = Array.isArray(productsResult?.data?.products)
    ? productsResult.data.products
    : [];
  const categories = Array.isArray(categoriesResult?.data)
    ? categoriesResult.data
    : [];

  const totalProducts = products.length;
  const lowStockItems = products.filter((p) => (p.stock ?? 0) < 25);
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.price || 0) * Number(p.stock ?? 0),
    0
  );

  return (
    <div className="flex-1 bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold mb-2">
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground">
              Manage your store catalog, stock levels, and merchandising
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            {categories.length} active categories
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Link href="/admin/products/new">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer h-full">
              <Package className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-semibold text-sm">Add Product</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Create new product listing
              </p>
            </Card>
          </Link>

          <Link href="/catalog">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer h-full">
              <Layers className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-semibold text-sm">View Storefront</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Browse live catalog items
              </p>
            </Card>
          </Link>

          <Link href="#inventory-overview">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer h-full">
              <BarChart3 className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-semibold text-sm">Inventory</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Track stock levels below
              </p>
            </Card>
          </Link>

          <Link href="/auth/sign-in">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer h-full">
              <ShieldCheck className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-semibold text-sm">Admin Access</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Manage authenticated session
              </p>
            </Card>
          </Link>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-6">
            <h3 className="text-muted-foreground text-sm font-semibold mb-2">
              Total Products
            </h3>
            <p className="text-3xl font-bold">{totalProducts}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Across {categories.length} categories
            </p>
          </Card>

          <Card className="p-6">
            <h3 className="text-muted-foreground text-sm font-semibold mb-2">
              Low Stock Items
            </h3>
            <p className="text-3xl font-bold flex items-center gap-2">
              {lowStockItems.length}
              {lowStockItems.length > 0 && (
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Products with fewer than 25 units
            </p>
          </Card>

          <Card className="p-6">
            <h3 className="text-muted-foreground text-sm font-semibold mb-2">
              Total Inventory Value
            </h3>
            <p className="text-3xl font-bold">
              $
              {totalInventoryValue.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Retail valuation of on-hand stock
            </p>
          </Card>
        </div>

        {/* Inventory Overview Table */}
        <Card id="inventory-overview" className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Inventory & Products Overview</h2>
            <span className="text-xs text-muted-foreground">
              Showing {products.length} items
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-3 pr-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Price</th>
                  <th className="py-3 px-4 font-medium">Stock</th>
                  <th className="py-3 pl-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const stock = product.stock ?? 0;
                  const statusLabel =
                    stock === 0
                      ? "Out of stock"
                      : stock < 25
                      ? "Low stock"
                      : "In stock";
                  const statusClass =
                    stock === 0
                      ? "bg-destructive/15 text-destructive"
                      : stock < 25
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";

                  return (
                    <tr
                      key={product.id}
                      className="border-b border-border/50 last:border-b-0"
                    >
                      <td className="py-3 pr-4 font-medium">{product.name}</td>
                      <td className="py-3 px-4 capitalize text-muted-foreground">
                        {product.category}
                      </td>
                      <td className="py-3 px-4">
                        ${Number(product.price).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">{stock}</td>
                      <td className="py-3 pl-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
