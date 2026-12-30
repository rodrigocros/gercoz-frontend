'use client';
import { useState, useMemo } from 'react';
import { useMenu } from '@/hooks/use-menu';
import type { MenuItem } from '@/hooks/use-menu';
import { useCreateOrder } from '@/hooks/use-orders';
import { useCategories } from '@/hooks/use-products';
import Cart from './components/cart';
import type { CartItem } from './components/cart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { extractApiError } from '@/lib/api-error';
import { formatBRL, formatQuantity } from '@/lib/number';
import {
  quantityStep,
  roundQuantity,
  SEM_SALDO_MESSAGE,
} from '@/lib/sale-quantity';

export default function PdvPage() {
  const { data: menu = [] } = useMenu();
  const { data: categories = [] } = useCategories();
  const createOrder = useCreateOrder();

  const [orderType, setOrderType] = useState<'MESA' | 'BALCAO'>('BALCAO');
  const [tableNumber, setTableNumber] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [cartError, setCartError] = useState<string | null>(null);
  const [stockAlerts, setStockAlerts] = useState<Record<string, string>>({});

  const filteredMenu = useMemo(
    () =>
      (menu as MenuItem[]).filter((item: MenuItem) => {
        if (!item.isActive) return false;
        if (item.canSell === false) return false;
        const matchesSearch = item.name
          .toLowerCase()
          .includes(search.toLowerCase());
        const matchesCategory =
          activeCategory === 'all' || item.categoryId === activeCategory;
        return matchesSearch && matchesCategory;
      }),
    [menu, search, activeCategory],
  );

  const addToCart = (item: MenuItem) => {
    const available = roundQuantity(Number(item.stock ?? 0));
    if (available <= 0) {
      setStockAlerts((prev) => ({
        ...prev,
        [item.id]: SEM_SALDO_MESSAGE,
      }));
      return;
    }

    const clearAlert = () => {
      setStockAlerts((alerts) => {
        if (!(item.id in alerts)) return alerts;
        const nextAlerts = { ...alerts };
        delete nextAlerts[item.id];
        return nextAlerts;
      });
    };

    const existing = cartItems.find((i) => i.itemId === item.id);
    if (existing) {
      const next = roundQuantity(
        existing.quantity + quantityStep(item.unit),
      );
      if (next > available) {
        setStockAlerts((alerts) => ({
          ...alerts,
          [item.id]: SEM_SALDO_MESSAGE,
        }));
        return;
      }
      clearAlert();
      setCartItems((prev) =>
        prev.map((i) =>
          i.itemId === item.id ? { ...i, quantity: next } : i,
        ),
      );
      return;
    }

    const initial =
      item.unit === 'UN' ? 1 : roundQuantity(Math.min(1, available));
    if (initial <= 0 || initial > available) {
      setStockAlerts((alerts) => ({
        ...alerts,
        [item.id]: SEM_SALDO_MESSAGE,
      }));
      return;
    }
    clearAlert();
    setCartItems((prev) => [
      ...prev,
      {
        itemId: item.id,
        name: item.name,
        unit: item.unit,
        quantity: initial,
        unitPrice: item.salePrice,
        notes: '',
        availableStock: available,
      },
    ]);
  };

  const handleQuantityChange = (itemId: string, quantity: number) => {
    setCartItems((prev) =>
      prev
        .map((i) => (i.itemId === itemId ? { ...i, quantity } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const handleNotesChange = (itemId: string, notes: string) => {
    setCartItems((prev) =>
      prev.map((i) => (i.itemId === itemId ? { ...i, notes } : i)),
    );
  };

  const handleRemove = (itemId: string) => {
    setCartItems((prev) => prev.filter((i) => i.itemId !== itemId));
  };

  const handleConfirm = async () => {
    setCartError(null);
    try {
      await createOrder.mutateAsync({
        type: orderType,
        tableNumber: orderType === 'MESA' ? Number(tableNumber) : undefined,
        items: cartItems.map(({ itemId, quantity, notes }) => ({
          itemId,
          quantity,
          notes: notes || undefined,
        })),
        discount: discount || undefined,
      });
      setCartItems([]);
      setDiscount(0);
      setTableNumber('');
      setStockAlerts({});
    } catch (err) {
      setCartError(extractApiError(err));
    }
  };

  return (
    <div className="flex flex-col md:flex-row md:h-[calc(100vh-4rem)]">
      <div className="flex-1 border-b p-4 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={orderType === 'BALCAO' ? 'default' : 'outline'}
              onClick={() => setOrderType('BALCAO')}
            >
              Balcão
            </Button>
            <Button
              size="sm"
              variant={orderType === 'MESA' ? 'default' : 'outline'}
              onClick={() => setOrderType('MESA')}
            >
              Mesa
            </Button>
          </div>
          {orderType === 'MESA' && (
            <div className="flex items-center gap-2">
              <Label className="text-sm shrink-0">Nº Mesa</Label>
              <Input
                type="number"
                aria-label="Nº Mesa"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="w-20 h-8"
              />
            </div>
          )}
          <Input
            placeholder="Buscar produto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full sm:ml-auto sm:w-48"
          />
        </div>

        <Tabs
          value={activeCategory}
          onValueChange={setActiveCategory}
          className="mb-3 max-w-full overflow-x-auto"
        >
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            {categories.map((c: { id: string; name: string }) => (
              <TabsTrigger key={c.id} value={c.id}>
                {c.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filteredMenu.map((item: MenuItem) => {
            const available = roundQuantity(Number(item.stock ?? 0));
            const cartQty =
              cartItems.find((i) => i.itemId === item.id)?.quantity ?? 0;
            const nextAdd = cartQty
              ? roundQuantity(cartQty + quantityStep(item.unit))
              : item.unit === 'UN'
                ? 1
                : roundQuantity(Math.min(1, available));
            const cannotAdd =
              available <= 0 || nextAdd <= 0 || nextAdd > available;
            const showWarning = cannotAdd || !!stockAlerts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`Adicionar ${item.name}`}
                onClick={() => addToCart(item)}
                disabled={cannotAdd}
                className="min-w-0 rounded-lg border p-3 text-left transition-transform hover:bg-gray-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <p className="font-medium text-sm">{item.name}</p>
                <p className="text-green-700 font-semibold text-sm mt-1">
                  {formatBRL(item.salePrice)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Saldo: {formatQuantity(available, item.unit)}
                </p>
                <p className="text-[11px] text-gray-400">
                  Unidade: {item.unit}
                </p>
                {cartQty > 0 && (
                  <Badge variant="secondary" className="mt-1 text-xs">
                    {formatQuantity(cartQty, item.unit)}
                  </Badge>
                )}
                {showWarning && (
                  <p className="mt-1 text-xs text-red-600">
                    {SEM_SALDO_MESSAGE}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full p-4 md:w-80 md:shrink-0">
        <Cart
          items={cartItems}
          discount={discount}
          error={cartError}
          onQuantityChange={handleQuantityChange}
          onNotesChange={handleNotesChange}
          onRemove={handleRemove}
          onDiscountChange={setDiscount}
          onConfirm={handleConfirm}
          isSubmitting={createOrder.isPending}
        />
      </div>
    </div>
  );
}
