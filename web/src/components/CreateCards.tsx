import { useNavigate } from '@tanstack/react-router'
import { type LucideIcon } from 'lucide-react'
import { NameForm } from '#/components/NameForm'
import { useCreatePlatform, useCreateProgram } from '#/lib/queries/platforms'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

function CreateCard({
  icon: Icon,
  step,
  title,
  description,
  children,
}: {
  icon?: LucideIcon
  step?: 1 | 2
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-[70svh] items-center justify-center">
      <div className="flex w-full max-w-md flex-col gap-6">
        {Icon && (
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/20">
            <Icon className="size-5" />
          </div>
        )}
        <div className="flex flex-col gap-2">
          {step && (
            <div className="flex items-center gap-3">
              <div className="flex gap-1" aria-hidden>
                {[1, 2].map((n) => (
                  <span
                    key={n}
                    className={cn(
                      'h-1 w-6 rounded-full',
                      n <= step ? 'bg-primary' : 'bg-muted',
                    )}
                  />
                ))}
              </div>
              <span className="font-medium text-muted-foreground text-xs">
                Step {step} of 2
              </span>
            </div>
          )}
          <h1 className="text-balance font-semibold text-2xl tracking-tight">
            {title}
          </h1>
          <p className="text-pretty text-muted-foreground">{description}</p>
        </div>
        <Card>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </div>
  )
}

export function CreatePlatformCard({
  step,
  title,
  description,
}: {
  step?: 1
  title: string
  description: string
}) {
  const createPlatform = useCreatePlatform()
  const navigate = useNavigate()

  return (
    <CreateCard
      step={step}
      title={title}
      description={description}
    >
      <NameForm
        label="Platform name"
        placeholder="Enter a name (e.g HackerOne)"
        submitLabel="Create platform"
        onSubmit={async (input) => {
          const platform = await createPlatform.mutateAsync(input)
          await navigate({
            to: '/platforms/$platformId',
            params: { platformId: String(platform.id) },
          })
        }}
      />
    </CreateCard>
  )
}

export function CreateProgramCard({
  platformId,
  step,
  title,
  description,
}: {
  platformId: number
  step?: 2
  title: string
  description: string
}) {
  const createProgram = useCreateProgram(platformId)
  const navigate = useNavigate()

  return (
    <CreateCard
      step={step}
      title={title}
      description={description}
    >
      <NameForm
        label="Program name"
        placeholder="Enter a name"
        submitLabel="Create program"
        onSubmit={async (input) => {
          const program = await createProgram.mutateAsync(input)
          await navigate({
            to: '/platforms/$platformId/programs/$programId/tasks',
            params: {
              platformId: String(platformId),
              programId: String(program.id),
            },
          })
        }}
      />
    </CreateCard>
  )
}
