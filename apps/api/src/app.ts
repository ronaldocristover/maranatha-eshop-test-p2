import { Hono } from "hono";
import type { AppDeps } from "./routes/products";
import { productRoutes } from "./routes/products";
import { adminAuthRoutes } from "./routes/admin-auth";
import { memberAuthRoutes } from "./routes/member-auth";
import { orderRoutes } from "./routes/orders";
import { adminOrderRoutes } from "./routes/admin-orders";
import { adminProductRoutes, type AdminProductDeps } from "./routes/admin-products";
import { requireAdmin } from "./lib/auth";
import { createS3Presigner } from "./lib/s3";

export function buildApp(input: AppDeps & Partial<Pick<AdminProductDeps, "uploads">>): Hono {
  // uploads opsional (test bisa inject mock); default: presigner S3/MinIO dari env
  const deps: AdminProductDeps = { ...input, uploads: input.uploads ?? createS3Presigner(input.env) };
  const app = new Hono();

  app.get("/health", (c) => c.json({ ok: true }));
  app.route("/api", productRoutes(deps));
  app.route("/api", memberAuthRoutes(deps));
  app.route("/api", orderRoutes(deps));

  // login/logout/me dilindungi middleware, tapi /api/admin/login harus tetap terbuka:
  // middleware dipasang di app utama, sedangkan login/logout/me didaftarkan SEBELUM middleware dijalankan
  app.route("/api", adminAuthRoutes(deps));

  app.use("/api/admin/*", requireAdmin(deps.env));
  app.route("/api", adminOrderRoutes(deps));
  app.route("/api", adminProductRoutes(deps));

  return app;
}
