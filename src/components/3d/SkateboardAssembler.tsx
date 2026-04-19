import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment, useGLTF } from '@react-three/drei'
import type { ProductWithDetails } from '@/types/database'

const PARTS = ['deck', 'trucks', 'wheels', 'grip'] as const
type Part = typeof PARTS[number]

interface SkateboardAssemblerProps {
  product: ProductWithDetails
}

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

export default function SkateboardAssembler({ product }: SkateboardAssemblerProps) {
  const models = product.assets?.filter(a => a.type === '3d-model') ?? []
  const modelsByPart: Partial<Record<Part, string>> = {}
  for (const part of PARTS) {
    const found = models.find(m => m.layer_slot === part)
    if (found) modelsByPart[part] = found.url
  }

  const [activeParts, setActiveParts] = useState<Set<Part>>(
    new Set(PARTS.filter(p => modelsByPart[p]))
  )

  function togglePart(part: Part) {
    setActiveParts(prev => {
      const next = new Set(prev)
      if (next.has(part)) next.delete(part)
      else next.add(part)
      return next
    })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1">
        <Canvas camera={{ position: [0, 2, 5], fov: 40 }} shadows>
          <ambientLight intensity={0.6} />
          <directionalLight position={[10, 10, 5]} intensity={1.2} castShadow />
          <Environment preset="warehouse" />
          <Suspense fallback={null}>
            {PARTS.map(part =>
              activeParts.has(part) && modelsByPart[part] ? (
                <Model key={part} url={modelsByPart[part]!} />
              ) : null
            )}
          </Suspense>
          <OrbitControls enablePan={false} autoRotate autoRotateSpeed={1} />
        </Canvas>
      </div>

      {Object.keys(modelsByPart).length > 0 && (
        <div className="flex gap-2 p-3 bg-neutral-950/80 flex-wrap">
          {PARTS.filter(p => modelsByPart[p]).map(part => (
            <button
              key={part}
              onClick={() => togglePart(part)}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                activeParts.has(part)
                  ? 'bg-orange-500 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
              }`}
            >
              {part}
            </button>
          ))}
        </div>
      )}

      {Object.keys(modelsByPart).length === 0 && (
        <div className="flex items-center justify-center h-full text-neutral-500 text-sm">
          3D model assets not yet assigned for this product.
        </div>
      )}
    </div>
  )
}
