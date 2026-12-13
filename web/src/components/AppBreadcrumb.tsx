import { Link, useMatches } from '@tanstack/react-router'
import { Fragment } from 'react'

import type { Selection } from '#/lib/selection'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'

export function AppBreadcrumb({
  selection: { platform, program },
}: {
  selection: Selection
}) {
  const page = [...useMatches()]
    .reverse()
    .find((m) => m.staticData.title)?.staticData
  if (!page?.title) return null

  const trail: { label: string; link?: React.ReactNode }[] = page.section
    ? [{ label: page.section }]
    : [
        ...(platform
          ? [
              {
                label: platform.name,
                link: (
                  <Link
                    to="/platforms/$platformId"
                    params={{ platformId: String(platform.id) }}
                  >
                    {platform.name}
                  </Link>
                ),
              },
            ]
          : []),
        ...(platform && program
          ? [
              {
                label: program.name,
                link: (
                  <Link
                    to="/platforms/$platformId/programs/$programId/tasks"
                    params={{
                      platformId: String(platform.id),
                      programId: String(program.id),
                    }}
                  >
                    {program.name}
                  </Link>
                ),
              },
            ]
          : []),
      ]

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {trail.map((crumb) => (
          <Fragment key={crumb.label}>
            <BreadcrumbItem>
              {crumb.link ? (
                <BreadcrumbLink asChild>{crumb.link}</BreadcrumbLink>
              ) : (
                crumb.label
              )}
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </Fragment>
        ))}
        <BreadcrumbItem>
          <BreadcrumbPage>{page.title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
