import { useEffect, useMemo, useState } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  type Edge,
  type Node,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { api, ApiError } from '../lib/api'
import type { GraphData } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { PageLoader } from '../components/ui/Spinner'

const TYPE_COLORS: Record<string, string> = {
  service: '#C1A0AC',
  incident: '#E08A8A',
  team: '#F0D9E4',
  memory: '#806C79',
  root_cause: '#4A3F4B',
}

function layoutNodes(raw: GraphData['nodes']): Node[] {
  const byType = new Map<string, GraphData['nodes']>()
  for (const n of raw) {
    const t = n.type || n.data?.type || 'other'
    if (!byType.has(t)) byType.set(t, [])
    byType.get(t)!.push(n)
  }
  const types = [...byType.keys()]
  const nodes: Node[] = []
  types.forEach((type, col) => {
    const group = byType.get(type)!
    group.forEach((n, row) => {
      nodes.push({
        id: n.id,
        position: { x: col * 260 + 40, y: row * 110 + 40 },
        data: { label: n.data?.label || n.id },
        style: {
          background: '#1E1A28',
          border: `1px solid ${TYPE_COLORS[type] || '#C1A0AC'}`,
          color: '#F0D9E4',
          borderRadius: 10,
          padding: 10,
          fontSize: 12,
          width: 180,
        },
      })
    })
  })
  return nodes
}

export function Graph() {
  const [data, setData] = useState<GraphData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const g = await api.graph()
        if (!cancelled) setData(g)
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.detail : 'Failed to load graph')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const nodes = useMemo(() => (data ? layoutNodes(data.nodes) : []), [data])
  const edges: Edge[] = useMemo(
    () =>
      (data?.edges || []).map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label || e.data?.relation,
        animated: false,
        style: { stroke: 'rgba(193,160,172,0.5)' },
        labelStyle: { fill: '#C1A0AC', fontSize: 10 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#C1A0AC' },
      })),
    [data],
  )

  if (loading) return <PageLoader label="Loading knowledge graph…" />
  if (error) return <p className="text-danger" role="alert">{error}</p>

  return (
    <div>
      <PageHeader
        title="Knowledge Graph"
        description="Services, teams, incidents, and causal links from organizational memory — positions are layout-only."
      />
      <div className="h-[70vh] overflow-hidden panel">
        {nodes.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-decanting">
            No graph nodes returned from the API.
          </div>
        ) : (
          <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
            <Background color="rgba(128,108,121,0.2)" gap={24} />
            <Controls />
            <MiniMap
              nodeColor="#4A3F4B"
              maskColor="rgba(22,19,31,0.75)"
              style={{ background: '#16131F' }}
            />
          </ReactFlow>
        )}
      </div>
    </div>
  )
}
