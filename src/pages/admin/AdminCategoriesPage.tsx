import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Plus, Edit, Trash2, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Category } from '@/types/database'

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  slug: z.string().min(2, 'Slug required').regex(/^[a-z0-9-]+$/, 'Lowercase, numbers, hyphens'),
  type: z.enum(['apparel', 'skateboard', 'accessories']),
  description: z.string().optional(),
})
type CatForm = z.infer<typeof schema>

const TYPE_LABELS: Record<string, string> = {
  apparel: 'Apparel',
  skateboard: 'Skateboard',
  accessories: 'Accessories',
}

export default function AdminCategoriesPage() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)

  const { data: categories = [], isLoading } = useQuery<Category[]>({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('type')
        .order('name')
      if (error) throw error
      return data
    },
  })

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<CatForm>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'apparel' },
  })

  function openCreate() {
    setEditing(null)
    reset({ name: '', slug: '', type: 'apparel', description: '' })
    setModalOpen(true)
  }

  function openEdit(cat: Category) {
    setEditing(cat)
    reset({
      name: cat.name,
      slug: cat.slug,
      type: cat.type as CatForm['type'],
      description: cat.description ?? '',
    })
    setModalOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (data: CatForm) => {
      if (editing) {
        const { error } = await supabase.from('categories').update(data).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('categories').insert(data)
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
      setModalOpen(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
    },
  })

  // Auto-generate slug from name
  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value
    if (!editing) {
      setValue('slug', name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Categories</h1>
          <p className="text-neutral-400 text-sm mt-1">{categories.length} categories</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
        >
          <Plus size={14} /> Add Category
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 text-xs uppercase tracking-wide">
                <th className="text-left px-5 py-3">Name</th>
                <th className="text-left px-5 py-3">Slug</th>
                <th className="text-left px-5 py-3">Type</th>
                <th className="text-left px-5 py-3">Description</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {categories.map(cat => (
                <tr key={cat.id} className="border-b border-neutral-800/50 hover:bg-neutral-800/40 transition">
                  <td className="px-5 py-3 text-white font-medium">{cat.name}</td>
                  <td className="px-5 py-3 text-neutral-400 font-mono text-xs">{cat.slug}</td>
                  <td className="px-5 py-3">
                    <span className="text-xs font-semibold bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                      {TYPE_LABELS[cat.type] ?? cat.type}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-neutral-400 text-xs">{cat.description ?? '—'}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        onClick={() => openEdit(cat)}
                        className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-700 rounded transition"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete "${cat.name}"? This will fail if products are assigned to it.`)) {
                            deleteMutation.mutate(cat.id)
                          }
                        }}
                        className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-red-400/10 rounded transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
              <h2 className="text-white font-semibold">{editing ? 'Edit Category' : 'New Category'}</h2>
              <button onClick={() => setModalOpen(false)} className="text-neutral-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(d => saveMutation.mutate(d))} className="p-6 space-y-4">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Name</label>
                <input
                  {...register('name')}
                  onChange={e => { register('name').onChange(e); handleNameChange(e) }}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Slug</label>
                <input
                  {...register('slug')}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {errors.slug && <p className="text-red-400 text-xs mt-1">{errors.slug.message}</p>}
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Type</label>
                <select
                  {...register('type')}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="apparel">Apparel</option>
                  <option value="skateboard">Skateboard</option>
                  <option value="accessories">Accessories</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Description (optional)</label>
                <input
                  {...register('description')}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              {saveMutation.error && (
                <p className="text-red-400 text-xs">{(saveMutation.error as Error).message}</p>
              )}
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 rounded-lg transition"
                >
                  {saveMutation.isPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
