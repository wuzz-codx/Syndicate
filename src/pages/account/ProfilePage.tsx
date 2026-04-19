import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { User, Phone, MapPin, Save } from 'lucide-react'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  address: z.string().optional(),
})
type ProfileForm = z.infer<typeof profileSchema>

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth()

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
  })

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name ?? '',
        phone: profile.phone ?? '',
        address: profile.address ?? '',
      })
    }
  }, [profile, reset])

  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: async (data: ProfileForm) => {
      const { error } = await supabase
        .from('profiles')
        .update(data)
        .eq('id', profile!.id)
      if (error) throw error
    },
    onSuccess: () => {
      refreshProfile()
    },
  })

  return (
    <div className="min-h-screen bg-neutral-950 py-12 px-4">
      <div className="max-w-xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-1">My Profile</h1>
        <p className="text-neutral-400 text-sm mb-8">Update your personal information</p>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          {/* Account info (read-only) */}
          <div className="flex items-center gap-3 mb-6 pb-6 border-b border-neutral-800">
            <div className="w-12 h-12 rounded-full bg-orange-500/20 flex items-center justify-center">
              <User size={22} className="text-orange-400" />
            </div>
            <div>
              <p className="text-white font-medium">{profile?.full_name || 'No name set'}</p>
              <p className="text-neutral-400 text-sm">{profile?.email}</p>
              <span className="inline-block mt-1 text-xs font-semibold uppercase tracking-wide bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                {profile?.role}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit(d => mutate(d))} className="space-y-5">
            {/* Full name */}
            <div>
              <label className="block text-sm text-neutral-300 mb-1.5">
                <User size={13} className="inline mr-1.5 text-neutral-500" />Full Name
              </label>
              <input
                {...register('full_name')}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              {errors.full_name && <p className="text-red-400 text-xs mt-1">{errors.full_name.message}</p>}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm text-neutral-300 mb-1.5">
                <Phone size={13} className="inline mr-1.5 text-neutral-500" />Phone Number
              </label>
              <input
                {...register('phone')}
                type="tel"
                placeholder="+63 9XX XXX XXXX"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm text-neutral-300 mb-1.5">
                <MapPin size={13} className="inline mr-1.5 text-neutral-500" />Default Shipping Address
              </label>
              <textarea
                {...register('address')}
                rows={3}
                placeholder="Street, Barangay, City, Province"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
              />
            </div>

            {isSuccess && (
              <p className="text-green-400 text-sm">Profile updated successfully.</p>
            )}
            {error && (
              <p className="text-red-400 text-sm">{(error as Error).message}</p>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition"
            >
              <Save size={14} />
              {isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
