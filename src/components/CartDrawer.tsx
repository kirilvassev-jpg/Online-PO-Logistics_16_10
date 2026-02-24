import { X, ShoppingCart, Plus, Minus, Trash2, Send, ArrowLeft, Trash } from 'lucide-react';
import { CartItem } from '../lib/supabase';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onExport: () => void;
  onBackToCatalog: () => void;
  onClearCart: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onExport,
  onBackToCatalog,
  onClearCart,
}: CartDrawerProps) {
  function handleClearCart() {
    if (window.confirm('Сигурни ли сте, че искате да изчистите количката? Всички артикули ще бъдат премахнати.')) {
      onClearCart();
    }
  }

  if (!isOpen) return null;

  const uniqueItemsCount = cartItems.length; // ✅ уникални артикули (редове)
  const totalQty = cartItems.reduce((sum, i) => sum + (i.quantity || 0), 0); // ✅ общо количество (само инфо)

  return (
    <>
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
        onClick={onClose}
      />

      <div className="fixed right-0 top-0 h-full w-full md:w-[500px] bg-white shadow-2xl z-50 flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-primary shadow-lg">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-6 h-6 text-white" />
            <div className="flex flex-col">
              <h2 className="text-2xl font-bold text-white">Количка</h2>

              {/* ✅ Ясна информация, без да “стряска” */}
              <div className="text-white/80 text-xs mt-1">
                Артикули: <span className="font-semibold text-white">{uniqueItemsCount}</span>
                {" • "}
                Общо количество: <span className="font-semibold text-white">{totalQty}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-white hover:bg-white/20 p-2 rounded-lg transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {cartItems.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">Количката е празна</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-gray-50 rounded-lg p-4 border-2 border-gray-200 hover:border-accent transition"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="text-xs font-medium text-accent mb-1">
                        {item.code_bora}
                      </div>
                      <h3 className="font-semibold text-primary">
                        {item.name}
                      </h3>
                      <div className="text-sm text-gray-600 mt-1">
                        {item.unit}
                      </div>
                    </div>
                    <button
                      onClick={() => onRemoveItem(item.id)}
                      className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      className="bg-white border border-gray-300 text-gray-700 w-9 h-9 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="flex flex-col items-center">
                      <label htmlFor={`quantity-${item.id}`} className="text-xs text-gray-500 mb-1">
                        Количество
                      </label>
                      <input
                        id={`quantity-${item.id}`}
                        type="number"
                        min="1"
                        step="1"
                        value={item.quantity}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || value === '0') return;
                          const numValue = parseInt(value, 10);
                          if (!isNaN(numValue) && numValue > 0) {
                            onUpdateQuantity(item.id, numValue);
                          }
                        }}
                        onBlur={(e) => {
                          const value = e.target.value;
                          if (value === '' || value === '0') {
                            onUpdateQuantity(item.id, 1);
                          }
                        }}
                        className="w-20 text-center font-bold text-gray-900 text-lg border-2 border-gray-300 rounded-lg py-1 focus:border-accent focus:outline-none"
                      />
                    </div>

                    <button
                      onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                      className="bg-white border border-gray-300 text-gray-700 w-9 h-9 rounded-lg hover:bg-gray-50 transition flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="border-t border-gray-200 p-6 bg-gray-50 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={onBackToCatalog}
                className="bg-gray-600 text-white py-4 px-4 rounded-lg font-semibold hover:bg-gray-700 transition transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg"
              >
                <ArrowLeft className="w-5 h-5" />
                Обратно
              </button>
              <button
                onClick={handleClearCart}
                className="bg-red-600 text-white py-4 px-4 rounded-lg font-semibold hover:bg-red-700 transition transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg"
              >
                <Trash className="w-5 h-5" />
                Изчисти
              </button>
            </div>
            <button
              onClick={onExport}
              className="w-full bg-accent text-white py-4 px-6 rounded-lg font-semibold hover:bg-accent-dark transition transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg"
            >
              <Send className="w-5 h-5" />
              Изпрати заявката
            </button>
          </div>
        )}
      </div>
    </>
  );
}