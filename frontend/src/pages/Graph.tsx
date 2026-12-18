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
  service: '#8BB1AD',
  incident: '#E6748E',
  team: '#A7BCBD',
  memory: '#E5A9A9',
  root_cause: '#243836',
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
          border: `1px solid ${TYPE_COLORS[type] || '#8BB1AD'}`,
          color: '#243836',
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
        style: { stroke: 'rgba(139,177,173,0.55)' },
        labelStyle: { fill: '#5A6E6C', fontSize: 10 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#8BB1AD' },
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
            <Background color="#C9D6D4" gap={24} />
            <Controls />
            <MiniMap
              nodeColor="#8BB1AD"
              maskColor="rgba(237,236,219,0.85)"
              style={{ background: '#EDECDB' }}
            />
          </ReactFlow>
        )}
      </div>
    </div>
  )
}
