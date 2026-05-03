import { Plus } from 'lucide-react';
import { Product } from '../lib/supabase';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  return (
    <div className="card-hover bg-gradient-to-br from-white to-blue-50 rounded-xl shadow-md p-6 border border-blue-100 hover:border-accent">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="text-sm font-medium text-accent mb-1">
            Код BORA: {product.code_bora}
          </div>
          <h3 className="text-xl font-bold text-primary mb-2">
            {product.name}
          </h3>
        </div>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <div className="text-lg font-semibold text-gray-700">
            Мерна единица: {product.unit}
          </div>
        </div>

        <button
          onClick={() => onAddToCart(product)}
          className="btn-3d btn-gradient-success text-white px-5 py-3 rounded-lg font-semibold transition flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Добави
        </button>
      </div>
    </div>
  );
}
