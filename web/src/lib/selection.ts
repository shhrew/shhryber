import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { useState } from 'react'

import { platformsQuery, programsQuery } from '#/lib/queries/platforms'

const toId = (v?: string) => (v === undefined ? undefined : Number(v))

// Pages without platform params (e.g. settings) keep showing the last selection.
export function useSelection() {
  const params = useParams({ strict: false })
  const fromUrl = {
    platformId: toId(params.platformId),
    programId: toId(params.programId),
  }
  const [last, setLast] = useState(fromUrl)
  if (
    fromUrl.platformId !== undefined &&
    (fromUrl.platformId !== last.platformId ||
      fromUrl.programId !== last.programId)
  ) {
    setLast(fromUrl)
  }
  const ids = fromUrl.platformId !== undefined ? fromUrl : last

  const { data: platforms } = useSuspenseQuery(platformsQuery)
  const programs =
    useQuery({
      ...programsQuery(ids.platformId ?? 0),
      enabled: ids.platformId !== undefined,
    }).data ?? []

  return {
    platforms,
    programs,
    platform: platforms.find((p) => p.id === ids.platformId),
    program: programs.find((p) => p.id === ids.programId),
  }
}

export type Selection = ReturnType<typeof useSelection>
