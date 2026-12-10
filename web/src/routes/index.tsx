import { createFileRoute } from '@tanstack/react-router'
import { ApiStatus } from '#/components/ApiStatus'
import { getApiHello } from '#/lib/api'

export const Route = createFileRoute('/')({
  loader: () => getApiHello(),
  component: Home,
})

function Home() {
  const data = Route.useLoaderData()

  return (
    <div className="p-8">
      <h1 className="text-4xl font-bold">shhryber</h1>
      <p className="mt-4 text-lg">
        Edit <code>src/routes/index.tsx</code> to get started.
      </p>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">API status</h2>
        <ApiStatus data={data} />
      </section>
    </div>
  )
}
