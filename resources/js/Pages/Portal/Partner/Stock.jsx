import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    Package,
    Save,
    Plus,
    Trash2,
    CheckCircle2,
    ShoppingBag,
} from 'lucide-react';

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
        product_type: 'reusable_pad',
        description: '',
        price_zmw: 25,
        is_free_at_hub: false,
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

    const bumpQty = (field, delta) => {
        const next = Math.max(0, Number(stockForm.data[field] || 0) + delta);
        stockForm.setData(field, next);
    };

    return (
        <MobileAppLayout
            title="Stock & Catalog"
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

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/80 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'inventory' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                        }`}
                    >
                        <Package className="w-3.5 h-3.5" />
                        <span>Live Inventory</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('catalog')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'catalog' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                        }`}
                    >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Catalog ({catalogProducts.length})</span>
                    </button>
                </div>

                {/* TAB 1: LIVE INVENTORY */}
                {activeTab === 'inventory' && (
                    <div className="bg-white/85 rounded-[24px] p-5 space-y-4">
                        <div>
                            <h3 className="text-sm font-extrabold text-[#2D2638]">Live Stock Quantities</h3>
                            <p className="text-xs text-[#7A6F8A] mt-0.5">
                                Synced directly with the Mwezi Hub Locator Map.
                            </p>
                        </div>

                        <form onSubmit={handleSaveStock} className="space-y-4">
                            {[
                                { field: 'free_pads_qty', label: 'Free Disposable Pad Packs' },
                                { field: 'emergency_kits_qty', label: 'Emergency Dignity Kits' },
                                { field: 'current_reusable_pads_stock', label: 'Reusable Washable Pad Packs' },
                            ].map((row) => (
                                <div key={row.field} className="space-y-1.5">
                                    <label className="block text-xs font-bold text-[#4A4158]">{row.label}</label>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => bumpQty(row.field, -10)}
                                            className="px-3 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#2D2638]"
                                        >
                                            -10
                                        </button>
                                        <input
                                            type="number"
                                            min="0"
                                            value={stockForm.data[row.field]}
                                            onChange={(e) => stockForm.setData(row.field, Math.max(0, Number(e.target.value)))}
                                            className="flex-1 text-center py-2.5 rounded-xl border border-slate-200 text-sm font-extrabold bg-white"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => bumpQty(row.field, 10)}
                                            className="px-3 py-2.5 rounded-xl bg-purple-50 text-xs font-bold text-[#7C3AED]"
                                        >
                                            +10
                                        </button>
                                    </div>
                                </div>
                            ))}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                                <div>
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">Pads Status Badge</label>
                                    <select
                                        value={stockForm.data.free_pad_stock_level}
                                        onChange={(e) => stockForm.setData('free_pad_stock_level', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs font-semibold bg-white"
                                    >
                                        <option value="in_stock">In Stock</option>
                                        <option value="low_stock">Low Stock</option>
                                        <option value="out_of_stock">Out of Stock</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">Emergency Kits Badge</label>
                                    <select
                                        value={stockForm.data.emergency_kit_stock_level}
                                        onChange={(e) => stockForm.setData('emergency_kit_stock_level', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs font-semibold bg-white"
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
                                className="w-full py-3.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>{stockForm.processing ? 'Saving...' : 'Save Live Inventory'}</span>
                            </button>
                        </form>
                    </div>
                )}

                {/* TAB 2: HUB PRODUCT CATALOG */}
                {activeTab === 'catalog' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowProductModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Add Hub Product</span>
                        </button>

                        {catalogProducts.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#7A6F8A]">
                                No affordable catalog items listed for this hub yet.
                            </div>
                        ) : (
                            catalogProducts.map((prod) => (
                                <div key={prod.id} className="bg-white/85 rounded-[22px] p-4 flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-bold uppercase text-[#7C3AED]">
                                            {prod.product_type?.replace(/_/g, ' ')}
                                        </span>
                                        <p className="text-xs font-bold text-[#2D2638] truncate">{prod.name}</p>
                                        <p className="text-[11px] text-[#7A6F8A] mt-0.5">
                                            {prod.is_free_at_hub ? 'Free at Hub' : `ZMW ${Number(prod.price_zmw || 0).toLocaleString()}`} · {prod.availability_status}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => router.delete(route('portal.partner.products.destroy', prod.id), { preserveScroll: true })}
                                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 shrink-0"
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
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <select
                        value={productForm.data.product_type}
                        onChange={(e) => productForm.setData('product_type', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="reusable_pad">Reusable Pad</option>
                        <option value="disposable_pad">Disposable Pad</option>
                        <option value="emergency_kit">Emergency Kit</option>
                        <option value="menstrual_cup">Menstrual Cup</option>
                        <option value="hygiene_soap">Hygiene Soap</option>
                    </select>
                    <input
                        type="number"
                        min="0"
                        value={productForm.data.price_zmw}
                        onChange={(e) => productForm.setData('price_zmw', e.target.value)}
                        placeholder="Price (ZMW)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <textarea
                        rows={2}
                        value={productForm.data.description}
                        onChange={(e) => productForm.setData('description', e.target.value)}
                        placeholder="Short product description..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#4A4158]">
                        <input
                            type="checkbox"
                            checked={productForm.data.is_free_at_hub}
                            onChange={(e) => productForm.setData('is_free_at_hub', e.target.checked)}
                            className="rounded text-[#7C3AED]"
                        />
                        <span>Provided free at this hub</span>
                    </label>
                    <button
                        type="submit"
                        disabled={productForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                    >
                        {productForm.processing ? 'Saving...' : 'Save Product'}
                    </button>
                </form>
            </AppModal>
        </MobileAppLayout>
    );
}
