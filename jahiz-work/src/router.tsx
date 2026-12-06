import { Link, createRouter } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { previewPathRewrite } from "@/lib/preview-path-prefix";
import { Button } from "@/components/ui/button";
import { routeTree } from "./routeTree.gen";

function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-center text-fg">
      <div>
        <p className="text-sm text-muted">404</p>
        <h1 className="tight mt-3 text-4xl">هذه الصفحة غير موجودة</h1>
        <Button asChild className="mt-6">
          <Link to="/">العودة للمعرض</Link>
        </Button>
      </div>
    </main>
  );
}

export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: previewPathRewrite(),
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: NotFound,
  });
}
