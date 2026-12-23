'use client';
import { useState } from 'react';
import { useProducts, useDeleteProduct, useCategories, useProduct, useUpdateProduct } from '@/hooks/use-products';
import type { Product, Category } from '@/hooks/use-products';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ProductForm from './components/product-form';
import FichaTecnicaModal from './components/ficha-tecnica-modal';
import TestRecordBadge from '@/components/test-record-badge';
import { formatBRL, formatPercent } from '@/lib/number';

function getMarginVariant(
  costPrice: number,
  salePrice: number,
): 'default' | 'secondary' | 'destructive' {
  if (salePrice === 0) return 'destructive';
  const pct = ((salePrice - costPrice) / salePrice) * 100;
  if (pct >= 40) return 'default';
  if (pct >= 20) return 'secondary';
  return 'destructive';
}

export default function ProductsPage() {
  const { data: products = [], isLoading } = useProducts();
  const { data: categories = [] } = useCategories();
  const deleteProduct = useDeleteProduct();
  const updateProduct = useUpdateProduct();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: editingProduct } = useProduct(editingId ?? '');
  const [fichaTecnicaId, setFichaTecnicaId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const filtered =
    activeCategory === 'all'
      ? products
      : products.filter((p: Product) => p.categoryId === activeCategory);

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Produtos</h1>
        <Button
          onClick={() => {
            setEditingId(null);
            setDialogOpen(true);
          }}
        >
          Novo Produto
        </Button>
      </div>

      <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">Todos</TabsTrigger>
          {categories.map((c: Category) => (
            <TabsTrigger key={c.id} value={c.id}>
              {c.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((product: Product) => (
            <Card key={product.id} className="relative">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    {product.name}
                    {!product.isActive ? (
                      <Badge variant="secondary">Rascunho</Badge>
                    ) : null}
                    <TestRecordBadge values={[product.name]} />
                  </CardTitle>
                  <Badge variant={getMarginVariant(product.costPrice, product.salePrice)}>
                    {product.salePrice > 0
                      ? formatPercent(
                          ((product.salePrice - product.costPrice) / product.salePrice) * 100,
                          0,
                        )
                      : 'N/A'}
                  </Badge>
                </div>
                {product.description && (
                  <p className="text-xs text-gray-500">{product.description}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex justify-between text-sm mb-3">
                  <span className="text-gray-500">
                    Custo: {formatBRL(product.costPrice)}
                  </span>
                  <span className="font-semibold">
                    Venda: {formatBRL(product.salePrice)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!product.isActive ? (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        updateProduct.mutate({ id: product.id, isActive: true })
                      }
                      disabled={updateProduct.isPending}
                    >
                      Publicar no cardápio
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setFichaTecnicaId(product.id)}
                  >
                    Ficha Técnica
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingId(product.id);
                      setDialogOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteProduct.mutate(product.id)}
                  >
                    x
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <ProductForm
            key={editingId ?? 'new'}
            product={editingId ? (editingProduct as Product ?? null) : null}
            onSuccess={() => { setDialogOpen(false); setEditingId(null); }}
          />
        </DialogContent>
      </Dialog>

      <FichaTecnicaModal
        productId={fichaTecnicaId}
        onClose={() => setFichaTecnicaId(null)}
      />
    </div>
  );
}
