import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment, useGLTF } from '@react-three/drei'
import type { ProductWithDetails } from '@/types/database'

interface OutfitBuilderProps {
  product: ProductWithDetails
}

const SLOTS = ['top', 'bottom', 'shoes', 'hat'] as const
type Slot = typeof SLOTS[number]

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

export default function OutfitBuilder({ product }: OutfitBuilderProps) {
  // Gather 3D assets by layer slot
  const models = product.assets?.filter(a => a.type === '3d-model') ?? []
  const modelsBySlot: Partial<Record<Slot, string>> = {}
  for (const slot of SLOTS) {
    const found = models.find(m => m.layer_slot === slot)
    if (found) modelsBySlot[slot] = found.url
  }

  const [activeSlots, setActiveSlots] = useState<Set<Slot>>(
    new Set(SLOTS.filter(s => modelsBySlot[s]))
  )

  function toggleSlot(slot: Slot) {
    setActiveSlots(prev => {
      const next = new Set(prev)
      if (next.has(slot)) next.delete(slot)
      else next.add(slot)
      return next
    })
  }

  return (
    <div className="flex flex-col h-full">
      {/* 3D Canvas */}
      <div className="flex-1">
        <Canvas camera={{ position: [0, 1.5, 3], fov: 45 }} shadows>
          <ambientLight intensity={0.5} />
          <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
          <Environment preset="city" />
          <Suspense fallback={null}>
            {SLOTS.map(slot =>
              activeSlots.has(slot) && modelsBySlot[slot] ? (
                <Model key={slot} url={modelsBySlot[slot]!} />
              ) : null
            )}
          </Suspense>
          <OrbitControls
            enablePan={false}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={Math.PI / 1.5}
          />
        </Canvas>
      </div>

      {/* Layer controls */}
      {Object.keys(modelsBySlot).length > 0 && (
        <div className="flex gap-2 p-3 bg-neutral-950/80 flex-wrap">
          {SLOTS.filter(s => modelsBySlot[s]).map(slot => (
            <button
              key={slot}
              onClick={() => toggleSlot(slot)}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                activeSlots.has(slot)
                  ? 'bg-orange-500 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
              }`}
            >
              {slot}
            </button>
          ))}
        </div>
      )}

      {Object.keys(modelsBySlot).length === 0 && (
        <div className="flex items-center justify-center h-full text-neutral-500 text-sm">
          3D model assets not yet assigned for this product.
        </div>
      )}
    </div>
  )
}
