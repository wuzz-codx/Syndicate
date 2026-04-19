import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency } from '@/lib/utils'
import { Plus, Edit, Trash2, X, Box, ImagePlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { ProductWithDetails, Category } from '@/types/database'

const productSchema = z.object({
  name: z.string().min(2, 'Name required'),
  slug: z.string().min(2, 'Slug required').regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers, hyphens only'),
  description: z.string().optional(),
  category_id: z.string().uuid('Select a category'),
  base_price: z.number().min(0, 'Price must be ≥ 0'),
  is_active: z.boolean(),
  has_3d_preview: z.boolean(),
  preview_type: z.enum(['outfit', 'skateboard']).nullable().optional(),
})
type ProductForm = z.infer<typeof productSchema>

export default function AdminProductsPage() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ProductWithDetails | null>(null)
  const [search, setSearch] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [variantSku, setVariantSku] = useState('')
  const [variantStock, setVariantStock] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: categories } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const { data: products, isLoading } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*, category:categories(*), variants:product_variants(*), assets:product_assets(*)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as ProductWithDetails[]
    },
  })

  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: { is_active: true, has_3d_preview: false },
  })

  function clearModal() {
    setImageFile(null)
    setImagePreview(null)
    setVariantSku('')
    setVariantStock(0)
  }

  function openCreate() {
    reset({ is_active: true, has_3d_preview: false })
    setEditing(null)
    clearModal()
    setModalOpen(true)
  }

  function openEdit(product: ProductWithDetails) {
    setEditing(product)
    clearModal()
    reset({
      name: product.name,
      slug: product.slug,
      description: product.description ?? '',
      category_id: product.category_id,
      base_price: product.base_price,
      is_active: product.is_active,
      has_3d_preview: product.has_3d_preview,
      preview_type: product.preview_type as 'outfit' | 'skateboard' | null | undefined,
    })
    setModalOpen(true)
  }

  const save = useMutation({
    mutationFn: async (data: ProductForm) => {
      const payload = {
        ...data,
        preview_type: data.has_3d_preview ? (data.preview_type ?? null) : null,
      }

      // 1. Upload image to storage if provided
      let imageUrl: string | null = null
      if (imageFile) {
        const ext = imageFile.name.split('.').pop() ?? 'jpg'
        const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
        const { data: uploaded, error: uploadErr } = await supabase.storage
          .from('products')
          .upload(path, imageFile, { upsert: true })
        if (uploadErr) throw new Error(`Image upload failed: ${uploadErr.message}`)
        const { data: { publicUrl } } = supabase.storage.from('products').getPublicUrl(uploaded.path)
        imageUrl = publicUrl
      }

      if (editing) {
        // 2a. Update existing product
        const { error } = await supabase.from('products').update(payload).eq('id', editing.id)
        if (error) throw error
        // Attach new image asset if uploaded
        if (imageUrl) {
          const { error: assetErr } = await supabase.from('product_assets').insert({
            product_id: editing.id,
            type: 'image',
            url: imageUrl,
            sort_order: editing.assets?.filter(a => a.type === 'image').length ?? 0,
          })
          if (assetErr) throw new Error(`Image asset save failed: ${assetErr.message}`)
        }
      } else {
        // 2b. Insert new product → get back the id
        const { data: product, error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single()
        if (error || !product) throw error ?? new Error('Product creation failed')

        // Attach image asset
        if (imageUrl) {
          const { error: assetErr } = await supabase.from('product_assets').insert({
            product_id: product.id,
            type: 'image',
            url: imageUrl,
            sort_order: 0,
          })
          if (assetErr) throw new Error(`Image asset save failed: ${assetErr.message}`)
        }

        // 3. Create default variant so product appears in inventory
        const sku = variantSku.trim() || `${data.slug.toUpperCase().replace(/-/g, '').slice(0, 12)}-001`
        const { error: varErr } = await supabase.from('product_variants').insert({
          product_id: product.id,
          sku,
          stock_qty: variantStock,
          low_stock_threshold: 5,
          additional_price: 0,
        })
        if (varErr) throw varErr
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] })
      qc.invalidateQueries({ queryKey: ['admin-inventory'] })
      clearModal()
      setModalOpen(false)
    },
  })

  const deleteProduct = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('products').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-products'] }),
  })

  const filtered = products?.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Products</h1>
          <p className="text-neutral-400 text-sm mt-1">{products?.length ?? 0} products</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
        >
          <Plus size={14} /> Add Product
        </button>
      </div>

      <input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search products…"
        className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2 text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
      />

      <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3">Product</th>
                <th className="text-left px-5 py-3">Category</th>
                <th className="text-left px-5 py-3">Price</th>
                <th className="text-left px-5 py-3">Variants</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-left px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-800">
                    <td colSpan={6} className="px-5 py-4"><div className="h-4 bg-neutral-800 rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : filtered?.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-neutral-500">No products</td></tr>
              ) : (
                filtered?.map(p => {
                  const img = p.assets?.find(a => a.type === 'image')
                  return (
                    <tr key={p.id} className="border-b border-neutral-800 hover:bg-neutral-800/30 transition">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-neutral-800 rounded-lg overflow-hidden shrink-0">
                            {img ? <img src={img.url} alt="" className="w-full h-full object-cover" /> : <Box size={16} className="m-auto mt-2.5 text-neutral-600" />}
                          </div>
                          <div>
                            <p className="text-white font-medium">{p.name}</p>
                            <p className="text-neutral-500 text-xs">{p.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-neutral-300 capitalize">{p.category?.type}</td>
                      <td className="px-5 py-3 text-orange-400 font-medium">{formatCurrency(p.base_price)}</td>
                      <td className="px-5 py-3 text-neutral-300">{p.variants?.length ?? 0}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs px-2.5 py-1 rounded-full ${p.is_active ? 'bg-green-500/15 text-green-400' : 'bg-neutral-700 text-neutral-400'}`}>
                          {p.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => openEdit(p)} className="text-neutral-400 hover:text-white transition"><Edit size={14} /></button>
                          <button
                            onClick={() => { if (confirm(`Delete "${p.name}"?`)) deleteProduct.mutate(p.id) }}
                            className="text-neutral-400 hover:text-red-400 transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => { clearModal(); setModalOpen(false) }} />
          <div className="relative bg-neutral-900 border border-neutral-800 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-white font-semibold">{editing ? 'Edit Product' : 'New Product'}</h2>
              <button onClick={() => { clearModal(); setModalOpen(false) }}><X size={18} className="text-neutral-400" /></button>
            </div>

            <form onSubmit={handleSubmit(d => save.mutate(d))} className="space-y-4">
              {save.error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3">
                  {(save.error as Error).message}
                </div>
              )}
              {[
                { label: 'Name', field: 'name', type: 'text', placeholder: 'Classic Tee' },
                { label: 'Slug', field: 'slug', type: 'text', placeholder: 'classic-tee' },
              ].map(({ label, field, type, placeholder }) => (
                <div key={field}>
                  <label className="block text-sm font-medium text-neutral-300 mb-1">{label}</label>
                  <input
                    {...register(field as keyof ProductForm)}
                    type={type}
                    placeholder={placeholder}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  {errors[field as keyof ProductForm] && (
                    <p className="text-red-400 text-xs mt-1">{(errors[field as keyof ProductForm] as { message?: string })?.message}</p>
                  )}
                </div>
              ))}

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-1">Base Price (₱)</label>
                <input
                  {...register('base_price', { valueAsNumber: true })}
                  type="number"
                  placeholder="599"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {errors.base_price && <p className="text-red-400 text-xs mt-1">{errors.base_price.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-1">Category</label>
                <select
                  {...register('category_id')}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="">Select category…</option>
                  {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {errors.category_id && <p className="text-red-400 text-xs mt-1">{errors.category_id.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-1">Description</label>
                <textarea
                  {...register('description')}
                  rows={3}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-neutral-300 cursor-pointer">
                  <input {...register('is_active')} type="checkbox" className="accent-orange-500" />
                  Active (visible in shop)
                </label>
                <label className="flex items-center gap-2 text-sm text-neutral-300 cursor-pointer">
                  <input {...register('has_3d_preview')} type="checkbox" className="accent-orange-500" />
                  Has 3D Preview
                </label>
              </div>

              {watch('has_3d_preview') && (
                <div>
                  <label className="block text-sm font-medium text-neutral-300 mb-1">Preview Type</label>
                  <select
                    {...register('preview_type')}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="">Select…</option>
                    <option value="outfit">Outfit Builder</option>
                    <option value="skateboard">Skateboard Assembler</option>
                  </select>
                </div>
              )}

              {/* Image Upload */}
              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-1">
                  Product Image {editing ? '(upload to add / replace)' : ''}
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => {
                    const file = e.target.files?.[0] ?? null
                    setImageFile(file)
                    setImagePreview(file ? URL.createObjectURL(file) : null)
                  }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative flex items-center justify-center border-2 border-dashed border-neutral-700 rounded-xl cursor-pointer hover:border-orange-500 transition overflow-hidden"
                  style={{ minHeight: '120px' }}
                >
                  {imagePreview ? (
                    <>
                      <img src={imagePreview} alt="Preview" className="w-full h-40 object-cover rounded-xl" />
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); setImageFile(null); setImagePreview(null) }}
                        className="absolute top-2 right-2 bg-black/60 rounded-full p-1 text-white hover:bg-black"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6 text-neutral-500">
                      <ImagePlus size={28} />
                      <span className="text-sm">Click to upload image</span>
                      <span className="text-xs">PNG, JPG, WEBP</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Default Variant — only when creating a new product */}
              {!editing && (
                <div className="border border-neutral-700 rounded-xl p-4 space-y-3">
                  <p className="text-sm font-semibold text-neutral-300">Default Variant</p>
                  <p className="text-xs text-neutral-500">A default variant is required so the product appears in Inventory. You can add more variants later.</p>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">SKU <span className="text-neutral-600">(leave blank to auto-generate)</span></label>
                    <input
                      value={variantSku}
                      onChange={e => setVariantSku(e.target.value)}
                      placeholder="e.g. CLASSICTEE-001"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Initial Stock Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={variantStock}
                      onChange={e => setVariantStock(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || save.isPending}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-500/50 text-white font-semibold py-2.5 rounded-lg transition"
              >
                {isSubmitting ? 'Saving…' : editing ? 'Save Changes' : 'Create Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
