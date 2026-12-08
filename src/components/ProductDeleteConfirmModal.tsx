import React from 'react';
import { Trash2 } from 'lucide-react';
import { useHistoryOverlay } from '../context/StoreContext';
import { Product } from '../types/store';
import { SneakerImage } from './SneakerImage';

interface ProductDeleteConfirmModalProps {
  product: Product | null;
  overlayId: string;
  deleting: boolean;
  isAr: boolean;
  formatPrice: (amount: number) => string;
  getCategoryLabel?: (catKeyOrId: string) => string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ProductDeleteConfirmModal: React.FC<ProductDeleteConfirmModalProps> = ({
  product,
  overlayId,
  deleting,
  isAr,
  formatPrice,
  getCategoryLabel,
  onConfirm,
  onCancel,
}) => {
  useHistoryOverlay(overlayId, Boolean(product), () => {
    if (!deleting) onCancel();
  });

  if (!product) return null;

  const categoryText = getCategoryLabel
    ? getCategoryLabel(product.categoryId || product.category)
    : product.category;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!deleting) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${overlayId}-title`}
        onClick={(e) => e.stopPropagation()}
        className="max-w-md w-full bg-white rounded-3xl p-6 shadow-2xl border border-neutral-100 space-y-5"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-red-50 text-[#DF1B33] flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3
              id={`${overlayId}-title`}
              className="font-display font-bold text-lg text-[#111114]"
            >
              {isAr ? 'تأكيد حذف المنتج' : 'Confirm Product Deletion'}
            </h3>
            <p className="text-xs text-neutral-500">
              {isAr
                ? 'لن يتم الحذف إلا بعد الضغط على زر حذف.'
                : 'Product will only be removed when you confirm.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F5F5F7] p-3.5 flex items-center gap-3.5 border border-neutral-200/70">
          <div className="w-16 h-16 rounded-xl bg-white overflow-hidden shrink-0 border border-neutral-200">
            <SneakerImage
              src={product.images?.[0] || ''}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-display font-bold text-sm sm:text-base text-[#111114] line-clamp-2">
              {product.name}
            </p>
            <p className="text-xs text-neutral-500 truncate tabular-nums">
              {categoryText} · {formatPrice(product.price)}
            </p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
          {isAr
            ? 'هل أنت متأكد من حذف هذا المنتج نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
            : 'Are you sure you want to permanently delete this product? This action cannot be undone.'}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-xs sm:text-sm font-bold text-[#111114] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void onConfirm()}
            className="px-6 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {deleting
              ? isAr
                ? 'جاري الحذف...'
                : 'Deleting...'
              : isAr
              ? 'حذف'
              : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
