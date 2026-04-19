import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatCurrency } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { ShoppingCart, Box, Eye, ChevronLeft } from 'lucide-react'
import type { ProductWithDetails } from '@/types/database'
import { lazy, Suspense } from 'react'

const OutfitBuilder = lazy(() => import('@/components/3d/OutfitBuilder'))
const SkateboardAssembler = lazy(() => import('@/components/3d/SkateboardAssembler'))

async function fetchProduct(slug: string) {
  const { data, error } = await supabase
    .from('products')
    .select(`*, category:categories(*), variants:product_variants(*), assets:product_assets(*)`)
    .eq('slug', slug)
    .eq('is_active', true)
    .single()
  if (error) throw error
  return data as unknown as ProductWithDetails
}

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const addItem = useCartStore(s => s.addItem)

  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProduct(slug!),
    enabled: !!slug,
  })

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [activeImage, setActiveImage] = useState(0)
  const [show3D, setShow3D] = useState(false)
  const [addedToCart, setAddedToCart] = useState(false)

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="aspect-square bg-neutral-900 rounded-2xl animate-pulse" />
          <div className="space-y-4">
            <div className="h-8 bg-neutral-900 rounded animate-pulse w-3/4" />
            <div className="h-6 bg-neutral-900 rounded animate-pulse w-1/4" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-neutral-400">
        Product not found
      </div>
    )
  }

  const images = product.assets?.filter(a => a.type === 'image') ?? []
  const selectedVariant = selectedVariantId
    ? product.variants?.find(v => v.id === selectedVariantId) ?? null
    : null
  const price = product.base_price + (selectedVariant?.additional_price ?? 0)

  // Group variants by size and color
  const sizes = [...new Set(product.variants?.map(v => v.size).filter(Boolean))]
  const colors = [...new Set(product.variants?.map(v => v.color).filter(Boolean))]
  const hasVariants = sizes.length > 0 || colors.length > 0

  function handleAddToCart() {
    if (!product) return
    if (hasVariants && !selectedVariant) return
    const variant = selectedVariant ?? product.variants?.[0]
    if (!variant) return

    addItem({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      variantLabel: [variant.size, variant.color].filter(Boolean).join(' / ') || 'Default',
      imageUrl: images[0]?.url ?? null,
      unitPrice: price,
      maxStock: variant.stock_qty,
    })
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-neutral-400 hover:text-white text-sm mb-6 transition"
      >
        <ChevronLeft size={16} /> Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Images / 3D */}
        <div>
          {show3D && product.has_3d_preview ? (
            <div className="aspect-square bg-neutral-900 rounded-2xl overflow-hidden">
              <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-neutral-400">Loading 3D…</div>}>
                {product.preview_type === 'outfit' ? (
                  <OutfitBuilder product={product} />
                ) : (
                  <SkateboardAssembler product={product} />
                )}
              </Suspense>
            </div>
          ) : (
            <div className="aspect-square bg-neutral-900 rounded-2xl overflow-hidden">
              {images[activeImage] ? (
                <img
                  src={images[activeImage].url}
                  alt={images[activeImage].alt_text ?? product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-600">
                  <Box size={40} />
                </div>
              )}
            </div>
          )}

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="flex gap-2 mt-3">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => { setActiveImage(i); setShow3D(false) }}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition ${
                    activeImage === i && !show3D ? 'border-orange-500' : 'border-neutral-800'
                  }`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
              {product.has_3d_preview && (
                <button
                  onClick={() => setShow3D(true)}
                  className={`w-16 h-16 rounded-lg border-2 flex items-center justify-center transition ${
                    show3D ? 'border-orange-500 bg-orange-500/10' : 'border-neutral-800 bg-neutral-800'
                  }`}
                >
                  <Eye size={18} className="text-orange-400" />
                </button>
              )}
            </div>
          )}
          {product.has_3d_preview && images.length <= 1 && (
            <button
              onClick={() => setShow3D(v => !v)}
              className="mt-3 flex items-center gap-2 text-sm text-orange-400 hover:text-orange-300 transition"
            >
              <Eye size={14} /> {show3D ? 'Hide 3D Preview' : 'View in 3D'}
            </button>
          )}
        </div>

        {/* Info */}
        <div>
          <p className="text-neutral-400 text-sm capitalize">{product.category?.type}</p>
          <h1 className="text-3xl font-bold text-white mt-1">{product.name}</h1>
          <p className="text-2xl font-semibold text-orange-400 mt-3">{formatCurrency(price)}</p>

          {product.description && (
            <p className="text-neutral-300 mt-4 leading-relaxed text-sm">{product.description}</p>
          )}

          {/* Variant selector */}
          {sizes.length > 0 && (
            <div className="mt-6">
              <p className="text-sm font-medium text-neutral-300 mb-2">Size</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map(size => {
                  const variant = product.variants?.find(v => v.size === size && (!selectedVariant?.color || v.color === selectedVariant.color))
                  const inStock = (variant?.stock_qty ?? 0) > 0
                  const isSelected = selectedVariant?.size === size
                  return (
                    <button
                      key={size}
                      disabled={!inStock}
                      onClick={() => setSelectedVariantId(variant?.id ?? null)}
                      className={`px-4 py-1.5 rounded-lg border text-sm font-medium transition ${
                        isSelected
                          ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                          : inStock
                          ? 'border-neutral-700 text-neutral-300 hover:border-neutral-500'
                          : 'border-neutral-800 text-neutral-600 cursor-not-allowed line-through'
                      }`}
                    >
                      {size}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {colors.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-neutral-300 mb-2">Color</p>
              <div className="flex flex-wrap gap-2">
                {colors.map(color => {
                  const variant = product.variants?.find(v => v.color === color && (!selectedVariant?.size || v.size === selectedVariant.size))
                  const inStock = (variant?.stock_qty ?? 0) > 0
                  const isSelected = selectedVariant?.color === color
                  return (
                    <button
                      key={color}
                      disabled={!inStock}
                      onClick={() => setSelectedVariantId(variant?.id ?? null)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition ${
                        isSelected
                          ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                          : inStock
                          ? 'border-neutral-700 text-neutral-300 hover:border-neutral-500'
                          : 'border-neutral-800 text-neutral-600 cursor-not-allowed'
                      }`}
                    >
                      {variant?.color_hex && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-neutral-700"
                          style={{ backgroundColor: variant.color_hex }}
                        />
                      )}
                      {color}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Stock */}
          {selectedVariant && (
            <p className={`text-sm mt-4 ${selectedVariant.stock_qty <= 5 ? 'text-yellow-400' : 'text-green-400'}`}>
              {selectedVariant.stock_qty === 0
                ? 'Out of stock'
                : selectedVariant.stock_qty <= 5
                ? `Only ${selectedVariant.stock_qty} left!`
                : 'In stock'}
            </p>
          )}

          {/* Add to Cart */}
          <button
            onClick={handleAddToCart}
            disabled={(hasVariants && !selectedVariant) || (selectedVariant?.stock_qty === 0)}
            className="w-full mt-6 flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition"
          >
            <ShoppingCart size={18} />
            {addedToCart ? 'Added!' : hasVariants && !selectedVariant ? 'Select Options' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </div>
  )
}
