import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import { computeStockLevel } from '@/utils/formHelpers';
import {
    Package,
    Save,
    Plus,
    Trash2,
    CheckCircle2,
    ShoppingBag,
} from 'lucide-react';

const STOCK_ROWS = [
    { field: 'free_pads_qty', label: 'Disposable Pads', unit: 'packs' },
    { field: 'emergency_kits_qty', label: 'Emergency Kits', unit: 'kits' },
    { field: 'current_reusable_pads_stock', label: 'Reusable Pads', unit: 'packs' },
];

export default function PartnerStock({ hub = null, catalogProducts = [] }) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('inventory');
    const [showProductModal, setShowProductModal] = useState(false);

    const stockForm = useForm({
        free_pad_stock_level: hub?.free_pad_stock_level || 'in_stock',
        emergency_kit_stock_level: hub?.emergency_kit_stock_level || 'in_stock',
        free_pads_qty: hub?.free_pads_qty ?? 0,
        emergency_kits_qty: hub?.emergency_kits_qty ?? 0,
        current_reusable_pads_stock: hub?.current_reusable_pads_stock ?? 0,
    });

    const productForm = useForm({
        name: '',
        product_type: 'reusable_pads',
        description: '',
        price_zmw: 25,
        is_subsidized: true,
        availability_status: 'available',
    });

    const handleSaveStock = (e) => {
        e.preventDefault();
        if (!hub) return;
        stockForm.post(route('portal.partner.inventory', hub.id), { preserveScroll: true });
    };

    const handleAddProduct = (e) => {
        e.preventDefault();
        productForm.post(route('portal.partner.products.store'), {
            preserveScroll: true,
            onSuccess: () => {
                productForm.reset('name', 'description');
                setShowProductModal(false);
            },
        });
    };

    const setQtyWithSmartStatus = (field, rawNext) => {
        const next = Math.max(0, Number(rawNext) || 0);
        const updates = { ...stockForm.data, [field]: next };
        if (field === 'free_pads_qty') {
            updates.free_pad_stock_level = computeStockLevel(next);
        } else if (field === 'emergency_kits_qty') {
            updates.emergency_kit_stock_level = computeStockLevel(next);
        }
        stockForm.setData(updates);
    };

    const bumpQty = (field, delta) => {
        setQtyWithSmartStatus(field, Number(stockForm.data[field] || 0) + delta);
    };

    return (
        <MobileAppLayout
            title="Stock"
            subtitle={hub?.organization_name || 'Live Hub Inventory'}
        >
            <Head title="Hub Stock & Catalog - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* Minimal 2-Tab Switcher */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-white/85 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'inventory' ? 'bg-[#7C3AED] text-white' : 'text-[#5E546B]'
                        }`}
                    >
                        <Package className="w-3.5 h-3.5 shrink-0" />
                        <span>Inventory</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('catalog')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'catalog' ? 'bg-[#7C3AED] text-white' : 'text-[#5E546B]'
                        }`}
                    >
                        <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                        <span>Catalog ({catalogProducts.length})</span>
                    </button>
                </div>

                {/* TAB 1: LIVE INVENTORY */}
                {activeTab === 'inventory' && (
                    <form
                        onSubmit={handleSaveStock}
                        className="bg-white/85 rounded-[24px] p-4 sm:p-5 space-y-4 overflow-hidden"
                    >
                        <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-[#2D2638]">Live Quantities</h3>
                            <span className="text-[10.5px] font-medium text-[#7A6F8A] shrink-0">
                                Synced to Hub Map
                            </span>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {STOCK_ROWS.map((row) => (
                                <div key={row.field} className="py-3 first:pt-0 last:pb-0 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="text-xs font-bold text-[#3C334B] leading-snug">
                                            {row.label}
                                        </label>
                                        <span className="text-[10.5px] font-semibold text-[#8A7F99] shrink-0">
                                            {row.unit}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => bumpQty(row.field, -10)}
                                            className="h-10 rounded-xl bg-slate-100 text-xs font-extrabold text-[#2D2638] flex items-center justify-center active:scale-95 transition"
                                        >
                                            -10
                                        </button>
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            min="0"
                                            value={stockForm.data[row.field]}
                                            onChange={(e) => setQtyWithSmartStatus(row.field, e.target.value)}
                                            className="w-full min-w-0 h-10 text-center rounded-xl border border-slate-200 text-sm font-extrabold bg-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => bumpQty(row.field, 10)}
                                            className="h-10 rounded-xl bg-purple-50 text-xs font-extrabold text-[#7C3AED] flex items-center justify-center active:scale-95 transition"
                                        >
                                            +10
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                            <div className="min-w-0">
                                <label className="block text-[11px] font-bold text-[#4A4158] mb-1 leading-snug">
                                    Pads Status
                                </label>
                                <select
                                    value={stockForm.data.free_pad_stock_level}
                                    onChange={(e) => stockForm.setData('free_pad_stock_level', e.target.value)}
                                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                                >
                                    <option value="in_stock">In Stock</option>
                                    <option value="low_stock">Low Stock</option>
                                    <option value="out_of_stock">Out of Stock</option>
                                </select>
                            </div>
                            <div className="min-w-0">
                                <label className="block text-[11px] font-bold text-[#4A4158] mb-1 leading-snug">
                                    Kits Status
                                </label>
                                <select
                                    value={stockForm.data.emergency_kit_stock_level}
                                    onChange={(e) => stockForm.setData('emergency_kit_stock_level', e.target.value)}
                                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                                >
                                    <option value="in_stock">In Stock</option>
                                    <option value="low_stock">Low Stock</option>
                                    <option value="out_of_stock">Out of Stock</option>
                                </select>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={stockForm.processing || !hub}
                            className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            <Save className="w-4 h-4 shrink-0" />
                            <span>{stockForm.processing ? 'Saving...' : 'Save Inventory'}</span>
                        </button>
                    </form>
                )}

                {/* TAB 2: HUB PRODUCT CATALOG */}
                {activeTab === 'catalog' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowProductModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Add Hub Product</span>
                        </button>

                        {catalogProducts.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#7A6F8A]">
                                No catalog items listed for this hub yet.
                            </div>
                        ) : (
                            catalogProducts.map((prod) => (
                                <div
                                    key={prod.id}
                                    className="bg-white/85 rounded-[22px] p-4 flex items-center justify-between gap-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <span className="text-[10px] font-bold uppercase text-[#7C3AED] block">
                                            {prod.product_type?.replace(/_/g, ' ')}
                                        </span>
                                        <p className="text-xs font-bold text-[#2D2638] leading-snug break-words">{prod.name}</p>
                                        <p className="text-[11px] text-[#7A6F8A] mt-0.5 leading-snug">
                                            {Number(prod.price_zmw || 0) === 0
                                                ? 'Free at Hub'
                                                : `ZMW ${Number(prod.price_zmw || 0).toLocaleString()}`}{' '}
                                            · {prod.availability_status?.replace(/_/g, ' ')}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.delete(route('portal.partner.products.destroy', prod.id), {
                                                preserveScroll: true,
                                            })
                                        }
                                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 shrink-0"
                                        aria-label="Remove product"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>

            <AppModal open={showProductModal} onClose={() => setShowProductModal(false)} title="Add Hub Product">
                <form onSubmit={handleAddProduct} className="space-y-3">
                    <input
                        type="text"
                        required
                        value={productForm.data.name}
                        onChange={(e) => productForm.setData('name', e.target.value)}
                        placeholder="Product Name (e.g. Washable Pad Pack - 4pcs)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <select
                        value={productForm.data.product_type}
                        onChange={(e) => productForm.setData('product_type', e.target.value)}
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="reusable_pads">Reusable Pads</option>
                        <option value="disposable_pads">Disposable Pads</option>
                        <option value="emergency_kit">Emergency Kit</option>
                        <option value="menstrual_cup">Menstrual Cup</option>
                        <option value="pain_relief">Pain Relief</option>
                    </select>
                    <input
                        type="number"
                        min="0"
                        value={productForm.data.price_zmw}
                        onChange={(e) => productForm.setData('price_zmw', e.target.value)}
                        placeholder="Price (ZMW — 0 for free)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <textarea
                        rows={2}
                        required
                        value={productForm.data.description}
                        onChange={(e) => productForm.setData('description', e.target.value)}
                        placeholder="Short product description..."
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#4A4158]">
                        <input
                            type="checkbox"
                            checked={productForm.data.is_subsidized}
                            onChange={(e) => productForm.setData('is_subsidized', e.target.checked)}
                            className="rounded text-[#7C3AED]"
                        />
                        <span>Subsidized / free community pricing</span>
                    </label>
                    <button
                        type="submit"
                        disabled={productForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {productForm.processing ? 'Saving...' : 'Save Product'}
                    </button>
                </form>
            </AppModal>
        </MobileAppLayout>
    );
}
