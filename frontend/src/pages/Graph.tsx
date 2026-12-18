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
  service: '#762E40',
  incident: '#9B3045',
  team: '#B7A18C',
  memory: '#A67C3D',
  root_cause: '#292421',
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
          background: '#FFFFFF',
          border: `1px solid ${TYPE_COLORS[type] || '#762E40'}`,
          color: '#292421',
          borderRadius: 8,
          padding: 10,
          fontSize: 12,
          width: 180,
          boxShadow: '0 1px 2px rgba(16,17,20,0.04)',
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
        animated: true,
        style: { stroke: 'rgba(118,46,64,0.55)' },
        labelStyle: { fill: '#6B5E52', fontSize: 10 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#762E40' },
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
          <div className="flex h-full items-center justify-center text-sm text-muted">
            No graph nodes returned from the API.
          </div>
        ) : (
          <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
            <Background color="#DDD2C3" gap={24} />
            <Controls />
            <MiniMap
              nodeColor="#762E40"
              maskColor="rgba(248,245,239,0.88)"
              style={{ background: '#F8F5EF' }}
            />
          </ReactFlow>
        )}
      </div>
    </div>
  )
}
